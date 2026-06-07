// Send transactional/campaign email via Brevo. BREVO_API_KEY stays server-side.
import { preflight } from '../_shared/cors.ts'
import { authenticate, errorJson, json, fetchWithTimeout, withRetry, rateLimit, logActivity } from '../_shared/utils.ts'

const BREVO_API_KEY = Deno.env.get('BREVO_API_KEY') ?? ''
const SENDER_EMAIL = Deno.env.get('BREVO_SENDER_EMAIL') ?? 'no-reply@axon.app'
const SENDER_NAME = Deno.env.get('BREVO_SENDER_NAME') ?? 'AXON'

interface Body {
  to?: string
  toName?: string
  subject?: string
  html?: string
  leadId?: string
  campaignId?: string
  ping?: boolean
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight()
  if (req.method !== 'POST') return errorJson('Method not allowed', 405)

  const auth = await authenticate(req)
  if (!auth) return errorJson('Unauthorized', 401)
  if (!rateLimit(`brevo:${auth.user.id}`, 60, 60000)) return errorJson('Rate limit exceeded', 429)

  let body: Body
  try { body = await req.json() } catch { return errorJson('Invalid JSON body') }

  if (body.ping) return json({ ok: true, configured: !!BREVO_API_KEY })
  if (!BREVO_API_KEY) return errorJson('Brevo is not configured on the server', 503)

  const to = (body.to ?? '').trim()
  const subject = (body.subject ?? '').trim()
  const html = body.html ?? ''
  if (!to || !subject || !html) return errorJson('to, subject, and html are required')

  try {
    const result = await withRetry(async () => {
      const res = await fetchWithTimeout('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-key': BREVO_API_KEY, accept: 'application/json' },
        body: JSON.stringify({
          sender: { email: SENDER_EMAIL, name: SENDER_NAME },
          to: [{ email: to, name: body.toName ?? to }],
          subject,
          htmlContent: html,
          tags: [body.campaignId ?? 'transactional'],
        }),
      }, 30000)
      if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text()).slice(0, 200)}`)
      return await res.json()
    }, 3, 600)

    await auth.db.from('email_events').insert({
      campaign_id: body.campaignId ?? null,
      lead_id: body.leadId ?? null,
      provider_message_id: result.messageId ?? null,
      event: 'sent',
      recipient: to,
    })
    await logActivity(auth.db, 'email.sent', { entity: 'brevo', metadata: { to, subject } })

    return json({ ok: true, messageId: result.messageId ?? null })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return errorJson(`Email send failed: ${msg}`, 502)
  }
})
