// Calls the read functions in schema.sql. With SUPABASE_URL and
// SUPABASE_SECRET_KEY set (the Webflow Cloud worker), calls go over HTTPS
// through Supabase's Data API. Otherwise (local scripts) they use DATABASE_URL.
import { config } from './config.ts'
import { readQuery } from './db.ts'

type Args = Record<string, unknown>

export const dataApiConfigured = () => Boolean(config.supabaseUrl && config.supabaseSecretKey)

async function viaDataApi<T>(name: string, args: Args): Promise<T> {
  const key = config.supabaseSecretKey
  const headers: Record<string, string> = { apikey: key, 'content-type': 'application/json' }
  // Older service_role keys are JWTs and also go in Authorization.
  if (key.startsWith('eyJ')) headers.authorization = `Bearer ${key}`
  const res = await fetch(`${config.supabaseUrl.replace(/\/+$/, '')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`Supabase ${name} failed: ${res.status} ${(await res.text()).slice(0, 200)}`)
  return res.json() as Promise<T>
}

async function viaPostgres<T>(name: string, args: Args): Promise<T> {
  const keys = Object.keys(args)
  // Function and argument names are fixed in this codebase, never user input.
  const call = `${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')})`
  const { rows } = await readQuery(`select * from ${call}`, Object.values(args))
  return (name === 'chunk_count' ? rows[0].chunk_count : rows) as T
}

export function rpc<T>(name: string, args: Args = {}): Promise<T> {
  return dataApiConfigured() ? viaDataApi<T>(name, args) : viaPostgres<T>(name, args)
}
