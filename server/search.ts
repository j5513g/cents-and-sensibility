import { embedQuery } from './embed.ts'
import { toVector } from './db.ts'
import { rpc } from './rpc.ts'

export type ChunkHit = {
  slug: string
  title: string
  content: string
  /** Cosine similarity to the query, 0–1. Step 5 uses it to decide if retrieval is weak. */
  similarity: number
  score: number
}

export type ArticleHit = {
  slug: string
  title: string
  topic: string
  summary: string
  score: number
  similarity: number
  snippet: string
}

const RRF_K = 50
const FULL_TEXT_WEIGHT = 1
const SEMANTIC_WEIGHT = 1.5
const CANDIDATES = 20

type ChunkRow = { slug: string; title: string; content: string; similarity: number | string; score: number | string }

// Hybrid search runs in the database (schema.sql): full-text and vector
// rankings combined by reciprocal rank fusion.
async function searchChunks(table: 'articles' | 'sources', query: string, vector: number[]): Promise<ChunkHit[]> {
  const rows = await rpc<ChunkRow[]>(table === 'articles' ? 'search_article_chunks' : 'search_source_chunks', {
    query,
    embedding: toVector(vector),
    candidates: CANDIDATES,
    rrf_k: RRF_K,
    fts_weight: FULL_TEXT_WEIGHT,
    sem_weight: SEMANTIC_WEIGHT,
  })
  return rows.map((r) => ({
    slug: r.slug,
    title: r.title,
    content: r.content,
    similarity: Number(r.similarity),
    score: Number(r.score),
  }))
}

/** Passages from the assistant's library of official pages. */
export async function searchSources(query: string, vector?: number[]) {
  return searchChunks('sources', query, vector ?? (await embedQuery(query)))
}

export async function hybridSearch(query: string, limit = 5, vector?: number[]) {
  const chunks = await searchChunks('articles', query, vector ?? (await embedQuery(query)))

  // Article score = its best chunk. Adding up chunks would favor longer articles.
  const meta = await articleMeta()
  const bySlug = new Map<string, ArticleHit>()
  for (const c of chunks) {
    const hit = bySlug.get(c.slug)
    if (hit) {
      hit.similarity = Math.max(hit.similarity, c.similarity)
    } else {
      const m = meta.get(c.slug)
      bySlug.set(c.slug, {
        slug: c.slug,
        title: c.title,
        topic: m?.topic ?? '',
        summary: m?.summary ?? '',
        score: c.score,
        similarity: c.similarity,
        snippet: c.content,
      })
    }
  }
  const articles = [...bySlug.values()].sort((a, b) => b.score - a.score).slice(0, limit)
  return { articles, chunks: chunks.slice(0, limit * 2) }
}

let metaCache: Map<string, { topic: string; summary: string }> | undefined

async function articleMeta() {
  if (!metaCache) {
    const rows = await rpc<{ slug: string; topic: string; summary: string }[]>('article_meta')
    metaCache = new Map(rows.map((r) => [r.slug, { topic: r.topic, summary: r.summary }]))
  }
  return metaCache
}

/** Link-only pages whose description matches the question. */
export async function searchReadingLinks(vector: number[], limit = 2) {
  const rows = await rpc<{ url: string; title: string; similarity: number | string }[]>('search_reading_links', {
    embedding: toVector(vector),
    max_links: limit,
  })
  return rows.map((r) => ({ title: r.title, url: r.url, similarity: Number(r.similarity) }))
}

/** Every passage of one article, in order, for "ask about this article". */
export async function articleChunks(slug: string): Promise<ChunkHit[]> {
  const rows = await rpc<{ slug: string; title: string; content: string }[]>('article_chunks', { article: slug })
  return rows.map((r) => ({ slug: r.slug, title: r.title, content: r.content, similarity: 1, score: 1 }))
}

/** Number of article passages, for the health check. */
export const chunkCount = () => rpc<number>('chunk_count')
