// Stripe webhook: verifies the Stripe-Signature header and syncs subscriptions.
// Public endpoint (no JWT). Set STRIPE_WEBHOOK_SECRET (whsec_...).
import { adminClient, errorJson, json } from '../_shared/utils.ts'

const WEBHOOK_SECRET = Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? ''

async function verify(payload: string, header: string): Promise<boolean> {
  if (!WEBHOOK_SECRET || !header) return false
  const parts = Object.fromEntries(header.split(',').map(p => p.split('=') as [string, string]))
  const t = parts['t']
  const v1 = parts['v1']
  if (!t || !v1) return false
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(WEBHOOK_SECRET),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${payload}`))
  const expected = Array.from(new Uint8Array(mac)).map(b => b.toString(16).padStart(2, '0')).join('')
  return expected === v1
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return errorJson('Method not allowed', 405)
  const sig = req.headers.get('stripe-signature') ?? ''
  const raw = await req.text()
  if (!(await verify(raw, sig))) return errorJson('Invalid signature', 401)

  let event: { type?: string; data?: { object?: Record<string, unknown> } }
  try { event = JSON.parse(raw) } catch { return errorJson('Invalid JSON') }

  const db = adminClient()
  const obj = event.data?.object ?? {}
  const orgId = (obj.metadata as Record<string, string> | undefined)?.org ?? null

  try {
    await db.from('activities').insert({
      organization_id: orgId,
      type: `webhook.stripe.${event.type ?? 'unknown'}`,
      entity: 'stripe',
      metadata: { id: obj.id },
    })

    if (orgId && (event.type === 'checkout.session.completed' || event.type === 'customer.subscription.updated')) {
      await db.from('subscriptions').upsert({
        organization_id: orgId,
        provider: 'stripe',
        provider_subscription_id: (obj.subscription as string) ?? (obj.id as string) ?? null,
        plan: 'pro',
        status: 'active',
      }, { onConflict: 'organization_id' })
    }
    if (orgId && event.type === 'customer.subscription.deleted') {
      await db.from('subscriptions').update({ status: 'canceled' }).eq('organization_id', orgId)
    }
  } catch { /* best-effort */ }

  return json({ received: true })
})
