// Secure Gemma AI proxy. Holds GEMINI_API_KEY server-side; the browser never
// sees it. Adds JWT auth, rate limiting, retry, timeout, and usage tracking.
import { preflight } from '../_shared/cors.ts'
import { authenticate, errorJson, json, fetchWithTimeout, withRetry, rateLimit, logActivity } from '../_shared/utils.ts'

const MODEL = 'gemma-3-27b-it'
const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY') ?? ''

interface Body { prompt?: string; ping?: boolean }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight()
  if (req.method !== 'POST') return errorJson('Method not allowed', 405)

  const auth = await authenticate(req)
  if (!auth) return errorJson('Unauthorized', 401)
  if (!rateLimit(`gemma:${auth.user.id}`, 30, 60000)) return errorJson('Rate limit exceeded', 429)

  let body: Body
  try { body = await req.json() } catch { return errorJson('Invalid JSON body') }

  if (body.ping) {
    return json({ ok: true, configured: !!GEMINI_API_KEY })
  }
  if (!GEMINI_API_KEY) return errorJson('Gemma is not configured on the server', 503)

  const prompt = (body.prompt ?? '').trim()
  if (!prompt) return errorJson('prompt is required')
  if (prompt.length > 20000) return errorJson('prompt too long (max 20000 chars)')

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${GEMINI_API_KEY}`

  try {
    const started = Date.now()
    const text = await withRetry(async () => {
      const res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      }, 30000)
      if (!res.ok) {
        const detail = await res.text()
        throw new Error(`Gemini ${res.status}: ${detail.slice(0, 200)}`)
      }
      const data = await res.json()
      const out = data?.candidates?.[0]?.content?.parts?.[0]?.text
      if (typeof out !== 'string') throw new Error('Empty response from Gemini')
      return out
    }, 3, 600)

    await logActivity(auth.db, 'ai.generate', {
      entity: 'gemma',
      metadata: { model: MODEL, prompt_chars: prompt.length, output_chars: text.length, ms: Date.now() - started },
    })

    return json({ text })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return errorJson(`Gemma request failed: ${msg}`, 502)
  }
})
