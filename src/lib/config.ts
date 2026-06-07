import type { AppConfig } from './types'

export function getConfig(): AppConfig {
  return {
    geminiKey: localStorage.getItem('axon_gemini_key') || '',
    supabaseUrl: localStorage.getItem('axon_custom_supabase_url') || '',
    supabaseKey: localStorage.getItem('axon_custom_supabase_key') || '',
    apolloKey: localStorage.getItem('axon_apollo_key') || '',
    rzpKeyId: localStorage.getItem('axon_rzp_key_id') || '',
    rzpKeySecret: localStorage.getItem('axon_rzp_key_secret') || '',
  }
}

export function saveConfig(config: Partial<AppConfig>) {
  if (config.geminiKey !== undefined) localStorage.setItem('axon_gemini_key', config.geminiKey)
  if (config.supabaseUrl !== undefined) localStorage.setItem('axon_custom_supabase_url', config.supabaseUrl)
  if (config.supabaseKey !== undefined) localStorage.setItem('axon_custom_supabase_key', config.supabaseKey)
  if (config.apolloKey !== undefined) localStorage.setItem('axon_apollo_key', config.apolloKey)
  if (config.rzpKeyId !== undefined) localStorage.setItem('axon_rzp_key_id', config.rzpKeyId)
  if (config.rzpKeySecret !== undefined) localStorage.setItem('axon_rzp_key_secret', config.rzpKeySecret)
}

export function isConfigured(): boolean {
  const c = getConfig()
  return !!(c.geminiKey && c.supabaseUrl && c.supabaseKey)
}
