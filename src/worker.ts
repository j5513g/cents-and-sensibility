// Webflow Cloud entry: /api/* is answered here, everything else is the built site.
import { handleApi } from '../server/api.ts'

interface Env {
  /** The built site, provided by the platform. */
  ASSETS: { fetch(request: Request): Promise<Response> }
  SUPABASE_URL?: string
  SUPABASE_SECRET_KEY?: string
  GEMINI_API_KEY?: string
  GEMINI_CHAT_MODEL?: string
  GEMINI_CHAT_FALLBACK_MODEL?: string
}

const SETTINGS = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'GEMINI_API_KEY', 'GEMINI_CHAT_MODEL', 'GEMINI_CHAT_FALLBACK_MODEL'] as const

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // The server code reads settings from process.env, like the local scripts do.
    for (const key of SETTINGS) {
      if (env[key]) process.env[key] = env[key]
    }
    const visitor = request.headers.get('cf-connecting-ip') ?? 'unknown'
    const api = await handleApi(request, visitor)
    return api ?? env.ASSETS.fetch(request)
  },
}
