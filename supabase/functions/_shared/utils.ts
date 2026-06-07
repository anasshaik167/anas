// Shared helpers for AXON Supabase Edge Functions (Deno runtime).
import { createClient, SupabaseClient, User } from 'https://esm.sh/@supabase/supabase-js@2.45.0'
import { corsHeaders } from './cors.ts'

export const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
export const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
export const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

export function errorJson(message: string, status = 400): Response {
  return json({ error: message }, status)
}

/** Service-role client — bypasses RLS. Use only for trusted server writes. */
export function adminClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } })
}

export interface AuthContext {
  user: User
  /** RLS-scoped client carrying the caller's JWT. */
  db: SupabaseClient
  orgId: string | null
}

/** Authenticate the caller from the Authorization header. Returns null if invalid. */
export async function authenticate(req: Request): Promise<AuthContext | null> {
  const authHeader = req.headers.get('Authorization') ?? ''
  const token = authHeader.replace(/^Bearer\s+/i, '')
  if (!token) return null
  const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  })
  const { data, error } = await db.auth.getUser(token)
  if (error || !data.user) return null
  let orgId: string | null = null
  try {
    const { data: prof } = await db.from('profiles').select('organization_id').eq('id', data.user.id).maybeSingle()
    orgId = (prof?.organization_id as string) ?? null
  } catch { /* ignore */ }
  return { user: data.user, db, orgId }
}

/** fetch with an AbortController timeout. */
export async function fetchWithTimeout(url: string, init: RequestInit, ms = 30000): Promise<Response> {
  const ctrl = new AbortController()
  const id = setTimeout(() => ctrl.abort(), ms)
  try {
    return await fetch(url, { ...init, signal: ctrl.signal })
  } finally {
    clearTimeout(id)
  }
}

/** Retry an async op with exponential backoff. */
export async function withRetry<T>(fn: () => Promise<T>, attempts = 3, baseMs = 500): Promise<T> {
  let lastErr: unknown
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn()
    } catch (err) {
      lastErr = err
      if (i < attempts - 1) await new Promise(r => setTimeout(r, baseMs * 2 ** i))
    }
  }
  throw lastErr
}

// Best-effort in-memory rate limiter (per warm instance).
const buckets = new Map<string, { count: number; reset: number }>()
export function rateLimit(key: string, limit = 30, windowMs = 60000): boolean {
  const now = Date.now()
  const b = buckets.get(key)
  if (!b || now > b.reset) {
    buckets.set(key, { count: 1, reset: now + windowMs })
    return true
  }
  if (b.count >= limit) return false
  b.count++
  return true
}

/** Record an activity / usage event (best-effort, never throws). */
export async function logActivity(
  db: SupabaseClient,
  type: string,
  opts: { entity?: string; entityId?: string; metadata?: Record<string, unknown> } = {},
): Promise<void> {
  try {
    await db.from('activities').insert({
      type,
      entity: opts.entity ?? null,
      entity_id: opts.entityId ?? null,
      metadata: opts.metadata ?? null,
    })
  } catch { /* non-fatal */ }
}
