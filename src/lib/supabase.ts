import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getConfig } from './config'

let client: SupabaseClient | null = null
let clientUrl = ''

export function getSupabase(): SupabaseClient {
  const config = getConfig()
  if (!config.supabaseUrl || !config.supabaseKey) {
    throw new Error('Supabase not configured')
  }
  if (!client || clientUrl !== config.supabaseUrl) {
    client = createClient(config.supabaseUrl, config.supabaseKey)
    clientUrl = config.supabaseUrl
  }
  return client
}
