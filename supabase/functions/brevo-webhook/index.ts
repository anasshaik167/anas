// Brevo email event webhook (delivered / opened / click / bounce / etc.).
// Public endpoint. Optionally protect with a ?token= shared secret (BREVO_WEBHOOK_TOKEN).
import { adminClient, errorJson, json } from '../_shared/utils.ts'

const WEBHOOK_TOKEN = Deno.env.get('BREVO_WEBHOOK_TOKEN') ?? ''

// Brevo event names -> our normalized event vocabulary.
const MAP: Record<string, string> = {
  delivered: 'delivered',
  opened: 'opened',
  unique_opened: 'opened',
  click: 'clicked',
  hard_bounce: 'bounced',
  soft_bounce: 'bounced',
  spam: 'bounced',
  request: 'sent',
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return errorJson('Method not allowed', 405)

  if (WEBHOOK_TOKEN) {
    const token = new URL(req.url).searchParams.get('token')
    if (token !== WEBHOOK_TOKEN) return errorJson('Invalid token', 401)
  }

  let payload: Record<string, unknown>
  try { payload = await req.json() } catch { return errorJson('Invalid JSON') }

  const events = Array.isArray(payload) ? payload : [payload]
  const db = adminClient()

  try {
    const rows = events.map((e) => {
      const ev = e as Record<string, unknown>
      const raw = String(ev.event ?? '')
      return {
        provider_message_id: (ev['message-id'] as string) ?? (ev.messageId as string) ?? null,
        event: MAP[raw] ?? raw,
        recipient: (ev.email as string) ?? null,
        metadata: ev,
      }
    })
    if (rows.length) await db.from('email_events').insert(rows)
  } catch { /* best-effort */ }

  return json({ received: true })
})
