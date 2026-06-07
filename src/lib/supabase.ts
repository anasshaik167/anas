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
    client = createClient(config.supabaseUrl, config.supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
    clientUrl = config.supabaseUrl
  }
  return client
}

/**
 * Invoke a Supabase Edge Function. The user's JWT is attached automatically by
 * supabase-js, so functions can authenticate the caller and enforce RLS.
 */
export async function invokeFunction<T = unknown>(
  name: string,
  body: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await getSupabase().functions.invoke<T>(name, { body })
  if (error) throw error
  if (data == null) throw new Error(`Empty response from ${name}`)
  return data
}
