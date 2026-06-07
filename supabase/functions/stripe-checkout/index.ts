// Create a Stripe Checkout Session. STRIPE_SECRET_KEY stays server-side.
import { preflight } from '../_shared/cors.ts'
import { authenticate, errorJson, json, fetchWithTimeout, withRetry, rateLimit, logActivity } from '../_shared/utils.ts'

const STRIPE_SECRET_KEY = Deno.env.get('STRIPE_SECRET_KEY') ?? ''

interface Body {
  priceId?: string
  mode?: 'payment' | 'subscription'
  amount?: number
  currency?: string
  productName?: string
  successUrl?: string
  cancelUrl?: string
  ping?: boolean
}

function form(params: Record<string, string>): string {
  return Object.entries(params).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight()
  if (req.method !== 'POST') return errorJson('Method not allowed', 405)

  const auth = await authenticate(req)
  if (!auth) return errorJson('Unauthorized', 401)
  if (!rateLimit(`stripe:${auth.user.id}`, 20, 60000)) return errorJson('Rate limit exceeded', 429)

  let body: Body
  try { body = await req.json() } catch { return errorJson('Invalid JSON body') }

  if (body.ping) return json({ ok: true, configured: !!STRIPE_SECRET_KEY })
  if (!STRIPE_SECRET_KEY) return errorJson('Stripe is not configured on the server', 503)

  const mode = body.mode ?? 'payment'
  const successUrl = body.successUrl ?? `${req.headers.get('origin') ?? ''}/#/billing?status=success`
  const cancelUrl = body.cancelUrl ?? `${req.headers.get('origin') ?? ''}/#/billing?status=cancel`

  const params: Record<string, string> = {
    mode,
    success_url: successUrl,
    cancel_url: cancelUrl,
    'metadata[org]': auth.orgId ?? '',
    'metadata[user]': auth.user.id,
  }
  if (body.priceId) {
    params['line_items[0][price]'] = body.priceId
    params['line_items[0][quantity]'] = '1'
  } else {
    const amount = Number(body.amount)
    if (!Number.isFinite(amount) || amount <= 0) return errorJson('priceId or amount is required')
    params['line_items[0][price_data][currency]'] = (body.currency ?? 'usd').toLowerCase()
    params['line_items[0][price_data][product_data][name]'] = body.productName ?? 'AXON Plan'
    params['line_items[0][price_data][unit_amount]'] = String(Math.round(amount * 100))
    params['line_items[0][quantity]'] = '1'
  }

  try {
    const session = await withRetry(async () => {
      const res = await fetchWithTimeout('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form(params),
      }, 30000)
      if (!res.ok) throw new Error(`Stripe ${res.status}: ${(await res.text()).slice(0, 200)}`)
      return await res.json()
    }, 3, 600)

    await logActivity(auth.db, 'payment.checkout_created', { entity: 'stripe', metadata: { mode, session_id: session.id } })
    return json({ url: session.url, sessionId: session.id })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return errorJson(`Checkout creation failed: ${msg}`, 502)
  }
})
