// The site's API as plain fetch handlers: /api/health, /api/search, /api/ask.
// Runs in the Webflow Cloud worker (src/worker.ts).
import { ask, type AskInput } from './ask.ts'
import { missingConfig } from './config.ts'
import { isBusy } from './gemini.ts'
import { rewrite, type RewriteInput } from './rewrite.ts'
import { chunkCount, hybridSearch } from './search.ts'

const json = (body: unknown, status = 200) => Response.json(body, { status })

// Each question costs one Gemini call and a search. Gemini's free tier allows
// about 15 a minute, so each visitor gets that many. Counts are kept per server
// instance, so this is a soft limit.
const ASK_LIMIT = 15
const WINDOW_MS = 60_000
const hits = new Map<string, number[]>()

function rateLimited(visitor: string) {
  const now = Date.now()
  const recent = (hits.get(visitor) ?? []).filter((t) => now - t < WINDOW_MS)
  if (hits.size > 5000) hits.clear()
  if (recent.length >= ASK_LIMIT) {
    hits.set(visitor, recent)
    return true
  }
  recent.push(now)
  hits.set(visitor, recent)
  return false
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length >= 1 && v.length <= max

function parseSearch(body: unknown) {
  if (!isObject(body) || !isText(body.query, 500)) return undefined
  const limit = body.limit ?? 5
  if (!Number.isInteger(limit) || (limit as number) < 1 || (limit as number) > 10) return undefined
  return { query: body.query.trim(), limit: limit as number }
}

function parseHistory(value: unknown) {
  const history = value ?? []
  if (!Array.isArray(history) || history.length > 8) return undefined
  for (const turn of history) {
    if (!isObject(turn) || (turn.role !== 'user' && turn.role !== 'assistant')) return undefined
    if (typeof turn.text !== 'string' || turn.text.length > 4000) return undefined
  }
  return history.map((t) => ({ role: t.role, text: t.text })) as AskInput['history']
}

function parseRewrite(body: unknown): RewriteInput | undefined {
  if (!isObject(body) || !isText(body.question, 1000)) return undefined
  const history = parseHistory(body.history)
  if (!history) return undefined
  return { question: body.question.trim(), history }
}

function parseAsk(body: unknown): AskInput | undefined {
  if (!isObject(body) || !isText(body.question, 1000)) return undefined
  const mode = body.mode ?? 'answer'
  if (mode !== 'answer' && mode !== 'tutor') return undefined
  if (body.articleSlug !== undefined && !isText(body.articleSlug, 100)) return undefined
  const history = parseHistory(body.history)
  if (!history) return undefined
  return { question: body.question.trim(), mode, articleSlug: body.articleSlug as string | undefined, history }
}

async function readJson(request: Request) {
  try {
    return await request.json()
  } catch {
    return undefined
  }
}

/** Returns a response for /api/* paths, or undefined for anything else. */
export async function handleApi(request: Request, visitor: string): Promise<Response | undefined> {
  const path = new URL(request.url).pathname.replace(/\/+$/, '')
  const routes = ['/api/health', '/api/search', '/api/ask', '/api/rewrite']
  if (!routes.some((r) => path.endsWith(r))) {
    return path.includes('/api/') ? json({ error: 'Not found' }, 404) : undefined
  }
  const missing = missingConfig()

  if (path.endsWith('/api/health')) {
    if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405)
    if (missing.length) return json({ ok: false, missing })
    try {
      return json({ ok: true, chunks: await chunkCount() })
    } catch (err) {
      console.error(err)
      return json({ ok: false, error: 'database unavailable' })
    }
  }

  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  if (path.endsWith('/api/search')) {
    if (missing.length) return json({ error: `Search is not configured (missing ${missing.join(', ')})` }, 503)
    const input = parseSearch(await readJson(request))
    if (!input?.query) return json({ error: 'Bad request' }, 400)
    try {
      return json(await hybridSearch(input.query, input.limit))
    } catch (err) {
      console.error(err)
      return json({ error: 'Search failed' }, 502)
    }
  }

  // /api/rewrite and /api/ask each cost one Gemini call, so they share the limit.
  if (rateLimited(visitor)) return json({ error: 'busy' }, 429)
  if (missing.length) return json({ error: `The assistant is not configured (missing ${missing.join(', ')})` }, 503)

  if (path.endsWith('/api/rewrite')) {
    const input = parseRewrite(await readJson(request))
    if (!input?.question) return json({ error: 'Bad request' }, 400)
    try {
      return json(await rewrite(input))
    } catch (err) {
      console.error(err)
      if (isBusy(err)) return json({ error: 'busy' }, 503)
      return json({ error: 'Could not rewrite the question' }, 502)
    }
  }

  // /api/ask
  const input = parseAsk(await readJson(request))
  if (!input?.question) return json({ error: 'Bad request' }, 400)
  try {
    return json(await ask(input))
  } catch (err) {
    console.error(err)
    if (isBusy(err)) return json({ error: 'busy' }, 503)
    return json({ error: 'The assistant could not answer' }, 502)
  }
}
