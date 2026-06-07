import type { AppConfig } from './types'

/**
 * Resolve Supabase connection settings.
 *
 * Production: set VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY at build time.
 * Local/dev: values entered in Workspace Connect are persisted to localStorage
 * as a fallback so the app can be tried without a rebuild.
 *
 * Secret keys (Gemma/Apollo/Razorpay/Stripe/Brevo) are intentionally NOT read
 * here — they live server-side in Supabase Edge Function secrets and never
 * touch the browser.
 */
export function getConfig(): AppConfig {
  const envUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
  return {
    supabaseUrl: envUrl || localStorage.getItem('axon_custom_supabase_url') || '',
    supabaseKey: envKey || localStorage.getItem('axon_custom_supabase_key') || '',
  }
}

/** True when Supabase comes from build-time env (production deployment). */
export function isEnvConfigured(): boolean {
  return !!(import.meta.env.VITE_SUPABASE_URL?.trim() && import.meta.env.VITE_SUPABASE_ANON_KEY?.trim())
}

export function saveConfig(config: Partial<AppConfig>) {
  if (config.supabaseUrl !== undefined) localStorage.setItem('axon_custom_supabase_url', config.supabaseUrl)
  if (config.supabaseKey !== undefined) localStorage.setItem('axon_custom_supabase_key', config.supabaseKey)
}

export function isConfigured(): boolean {
  const c = getConfig()
  return !!(c.supabaseUrl && c.supabaseKey)
}
