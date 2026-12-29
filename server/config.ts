// Reads settings from the environment. Scripts load .env first; the Webflow
// Cloud worker copies its environment variables into process.env (src/worker.ts).
export const EMBED_DIM = 768 // must match vector(768) in schema.sql

const env = (key: string) => process.env[key] ?? ''

// Getters, so values set after import (by the worker) are still seen.
export const config = {
  get databaseUrl() {
    return env('DATABASE_URL')
  },
  /** https://<project>.supabase.co, for the Data API (Webflow Cloud). */
  get supabaseUrl() {
    return env('SUPABASE_URL')
  },
  /** Supabase secret key (server only, never in browser code). */
  get supabaseSecretKey() {
    return env('SUPABASE_SECRET_KEY')
  },
  get geminiApiKey() {
    return env('GEMINI_API_KEY')
  },
  get embedModel() {
    return env('GEMINI_EMBED_MODEL') || 'gemini-embedding-001'
  },
  get chatModel() {
    return env('GEMINI_CHAT_MODEL') || 'gemini-3.5-flash-lite'
  },
  /** Used once when the main chat model is overloaded or too slow. */
  get chatFallbackModel() {
    return env('GEMINI_CHAT_FALLBACK_MODEL') || 'gemini-3.1-flash-lite'
  },
}

export function missingConfig() {
  const missing: string[] = []
  if (!config.databaseUrl && !(config.supabaseUrl && config.supabaseSecretKey)) {
    missing.push('SUPABASE_URL and SUPABASE_SECRET_KEY')
  }
  if (!config.geminiApiKey) missing.push('GEMINI_API_KEY')
  return missing
}

export function requireConfig() {
  const missing = missingConfig()
  if (missing.length) {
    throw new Error(`Missing ${missing.join(', ')}. Copy .env.example to .env and fill it in.`)
  }
}
