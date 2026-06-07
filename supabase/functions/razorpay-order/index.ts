// Create a Razorpay order. Secret stays server-side; returns order + public key_id.
import { preflight } from '../_shared/cors.ts'
import { authenticate, errorJson, json, fetchWithTimeout, withRetry, rateLimit, logActivity } from '../_shared/utils.ts'

const KEY_ID = Deno.env.get('RAZORPAY_KEY_ID') ?? ''
const KEY_SECRET = Deno.env.get('RAZORPAY_KEY_SECRET') ?? ''

interface Body { amount?: number; currency?: string; leadId?: string; description?: string; ping?: boolean }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight()
  if (req.method !== 'POST') return errorJson('Method not allowed', 405)

  const auth = await authenticate(req)
  if (!auth) return errorJson('Unauthorized', 401)
  if (!rateLimit(`rzp:${auth.user.id}`, 20, 60000)) return errorJson('Rate limit exceeded', 429)

  let body: Body
  try { body = await req.json() } catch { return errorJson('Invalid JSON body') }

  if (body.ping) return json({ ok: true, configured: !!(KEY_ID && KEY_SECRET) })
  if (!KEY_ID || !KEY_SECRET) return errorJson('Razorpay is not configured on the server', 503)

  const amount = Number(body.amount)
  if (!Number.isFinite(amount) || amount <= 0) return errorJson('amount (in major units) is required')
  const currency = (body.currency ?? 'INR').toUpperCase()

  try {
    const order = await withRetry(async () => {
      const res = await fetchWithTimeout('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${btoa(`${KEY_ID}:${KEY_SECRET}`)}`,
        },
        body: JSON.stringify({
          amount: Math.round(amount * 100), // paise/cents
          currency,
          notes: { org: auth.orgId ?? '', lead: body.leadId ?? '' },
        }),
      }, 30000)
      if (!res.ok) throw new Error(`Razorpay ${res.status}: ${(await res.text()).slice(0, 200)}`)
      return await res.json()
    }, 3, 600)

    await auth.db.from('transactions').insert({
      lead_id: body.leadId ?? null,
      amount,
      description: body.description ?? 'Razorpay order',
      method: 'razorpay',
      status: 'Pending',
    })
    await logActivity(auth.db, 'payment.order_created', { entity: 'razorpay', metadata: { amount, currency, order_id: order.id } })

    return json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId: KEY_ID })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return errorJson(`Order creation failed: ${msg}`, 502)
  }
})
