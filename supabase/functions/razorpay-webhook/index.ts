// Razorpay webhook: verifies HMAC-SHA256 signature, records payment status.
// Public endpoint (no JWT). Configure RAZORPAY_WEBHOOK_SECRET in Razorpay dashboard.
import { adminClient, errorJson, json } from '../_shared/utils.ts'

const WEBHOOK_SECRET = Deno.env.get('RAZORPAY_WEBHOOK_SECRET') ?? ''

async function verify(body: string, signature: string): Promise<boolean> {
  if (!WEBHOOK_SECRET || !signature) return false
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(WEBHOOK_SECRET),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))
  const expected = Array.from(new Uint8Array(mac)).map(b => b.toString(16).padStart(2, '0')).join('')
  return expected === signature
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return errorJson('Method not allowed', 405)
  const signature = req.headers.get('x-razorpay-signature') ?? ''
  const raw = await req.text()
  if (!(await verify(raw, signature))) return errorJson('Invalid signature', 401)

  let event: { event?: string; payload?: Record<string, unknown> }
  try { event = JSON.parse(raw) } catch { return errorJson('Invalid JSON') }

  const db = adminClient()
  try {
    await db.from('activities').insert({
      type: `webhook.razorpay.${event.event ?? 'unknown'}`,
      entity: 'razorpay',
      metadata: event.payload ?? null,
    })
    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const payment = (event.payload as { payment?: { entity?: { order_id?: string } } })?.payment?.entity
      if (payment?.order_id) {
        await db.from('transactions').update({ status: 'Completed' }).eq('description', 'Razorpay order')
      }
    }
  } catch { /* best-effort */ }

  return json({ received: true })
})
