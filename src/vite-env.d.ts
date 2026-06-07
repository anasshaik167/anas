/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL, e.g. https://xxxx.supabase.co */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase anon/public key (safe to expose; protected by RLS) */
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** Optional public site URL used for OAuth redirects */
  readonly VITE_SITE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
