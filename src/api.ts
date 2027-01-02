// The API is served by the same worker as the site (src/worker.ts). BASE_URL is
// the Webflow mount path ("/" at the root), so this works under a sub-path too.
const API_URL = import.meta.env.BASE_URL.replace(/\/$/, '')

export type Mode = 'answer' | 'tutor'
export type Turn = { role: 'user' | 'assistant'; text: string }
export type Citation = { n: number; title: string; url: string; slug?: string }

export type AskReply = {
  kind: 'site' | 'outside' | 'refused' | 'none'
  text: string
  citations: Citation[]
  articles: string[]
  furtherReading?: { title: string; url: string }[]
  disclaimer: string
}

export class BusyError extends Error {}

/** The Rewrite button: a clearer version of the question, for the student to check. */
export async function rewriteApi(body: { question: string; history: Turn[] }): Promise<{ question: string; changed: boolean }> {
  const res = await fetch(`${API_URL}/api/rewrite`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (res.status === 429 || res.status === 503) throw new BusyError()
  if (!res.ok) throw new Error(`rewrite failed: ${res.status}`)
  return res.json()
}

export async function askApi(
  body: { question: string; mode: Mode; articleSlug?: string; history: Turn[] },
  signal?: AbortSignal,
): Promise<AskReply> {
  const res = await fetch(`${API_URL}/api/ask`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  // 429: our own rate limit. 503: Gemini is busy.
  if (res.status === 429 || res.status === 503) throw new BusyError()
  if (!res.ok) throw new Error(`ask failed: ${res.status}`)
  return res.json()
}
