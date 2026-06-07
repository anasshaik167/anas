// Apollo.io lead discovery. Holds APOLLO_API_KEY server-side, searches,
// deduplicates against existing org leads, inserts org-scoped rows.
import { preflight } from '../_shared/cors.ts'
import { authenticate, errorJson, json, fetchWithTimeout, withRetry, rateLimit, logActivity } from '../_shared/utils.ts'

const APOLLO_API_KEY = Deno.env.get('APOLLO_API_KEY') ?? ''

interface Body { niche?: string; titles?: string[]; perPage?: number; ping?: boolean }

interface ApolloPerson {
  name?: string
  email?: string
  linkedin_url?: string
  country?: string
  organization?: { name?: string; website_url?: string; estimated_num_employees?: number }
  phone_numbers?: { sanitized_number?: string }[]
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight()
  if (req.method !== 'POST') return errorJson('Method not allowed', 405)

  const auth = await authenticate(req)
  if (!auth) return errorJson('Unauthorized', 401)
  if (!auth.orgId) return errorJson('No organization for user', 400)
  if (!rateLimit(`apollo:${auth.user.id}`, 10, 60000)) return errorJson('Rate limit exceeded', 429)

  let body: Body
  try { body = await req.json() } catch { return errorJson('Invalid JSON body') }

  if (body.ping) return json({ ok: true, configured: !!APOLLO_API_KEY })
  if (!APOLLO_API_KEY) return errorJson('Apollo is not configured on the server', 503)

  const niche = (body.niche ?? '').trim()
  if (!niche) return errorJson('niche is required')
  const perPage = Math.min(Math.max(body.perPage ?? 10, 1), 25)
  const titles = body.titles?.length ? body.titles : ['CEO', 'Founder', 'Owner', 'Managing Director']

  let people: ApolloPerson[] = []
  try {
    people = await withRetry(async () => {
      const res = await fetchWithTimeout('https://api.apollo.io/v1/mixed_people/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Api-Key': APOLLO_API_KEY },
        body: JSON.stringify({ q_keywords: niche, person_titles: titles, per_page: perPage }),
      }, 30000)
      if (!res.ok) throw new Error(`Apollo ${res.status}: ${(await res.text()).slice(0, 200)}`)
      const data = await res.json()
      return (data.people ?? []) as ApolloPerson[]
    }, 3, 600)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return errorJson(`Apollo request failed: ${msg}`, 502)
  }

  if (people.length === 0) return json({ inserted: [], duplicates: 0 })

  // Dedupe against existing org leads by email (case-insensitive) and business name.
  const { data: existing } = await auth.db.from('leads').select('email, business_name')
  const seenEmail = new Set<string>()
  const seenName = new Set<string>()
  for (const e of existing ?? []) {
    if (e.email) seenEmail.add(String(e.email).toLowerCase())
    if (e.business_name) seenName.add(String(e.business_name).toLowerCase())
  }

  const rows: Record<string, unknown>[] = []
  let duplicates = 0
  for (const p of people) {
    const org = p.organization
    const businessName = org?.name || p.name || 'Unknown'
    const email = p.email?.toLowerCase() ?? null
    if ((email && seenEmail.has(email)) || seenName.has(businessName.toLowerCase())) {
      duplicates++
      continue
    }
    if (email) seenEmail.add(email)
    seenName.add(businessName.toLowerCase())
    rows.push({
      organization_id: auth.orgId,
      created_by: auth.user.id,
      business_name: businessName,
      industry: niche,
      owner_name: p.name ?? null,
      email: p.email ?? null,
      phone: p.phone_numbers?.[0]?.sanitized_number ?? null,
      website: org?.website_url ?? null,
      linkedin: p.linkedin_url ?? null,
      country: p.country || 'US',
      revenue_estimate: org?.estimated_num_employees ? org.estimated_num_employees * 150000 : null,
      employee_count: org?.estimated_num_employees ?? null,
      status: 'Lead',
      deal_size: 10000,
    })
  }

  if (rows.length === 0) return json({ inserted: [], duplicates })

  const { data: inserted, error } = await auth.db.from('leads').insert(rows).select()
  if (error) return errorJson(`Insert failed: ${error.message}`, 500)

  await logActivity(auth.db, 'lead.imported', {
    entity: 'apollo',
    metadata: { niche, inserted: inserted?.length ?? 0, duplicates },
  })

  return json({ inserted: inserted ?? [], duplicates })
})
