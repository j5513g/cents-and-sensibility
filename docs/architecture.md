# Architecture

Webflow Cloud runs everything as one Cloudflare Worker (`src/worker.ts`): it answers `/api/*` and serves the built React site for every other address. The worker reads the database over HTTPS through Supabase's Data API, because Workers can't open a direct Postgres connection with Supabase's certificate. Supabase holds the searchable text, and Gemini creates embeddings and writes answers. Indexing runs ahead of time from scripts, so the live site never browses the web.

## System overview

```mermaid
flowchart LR
  subgraph Browser["Student's browser"]
    UI["React site<br/>src/pages, src/components"]
    Local["Local search and calculators<br/>src/content/textSearch.ts, finance.ts"]
    Chat["Assistant panel<br/>src/chat"]
    Store[("localStorage<br/>chat history, theme")]
    UI --> Local
    UI --> Chat
    Chat <--> Store
  end

  subgraph Webflow["Webflow Cloud worker (src/worker.ts)"]
    Static["Built site<br/>dist/client"]
    API["API handlers<br/>server/api.ts"]
    Ask["Answer pipeline<br/>server/ask.ts"]
    Search["Hybrid search<br/>server/search.ts"]
    API -->|"POST /api/ask<br/>15 per minute"| Ask
    API -->|"POST /api/search"| Search
    Ask --> Search
  end

  subgraph Supabase["Supabase Postgres + pgvector"]
    RPC["Data API<br/>read functions (schema.sql)"]
    DB[("articles, chunks<br/>sources, source_chunks<br/>reading_links")]
    RPC --> DB
  end

  Gemini["Google Gemini<br/>embeddings + chat"]

  UI -->|"page load"| Static
  Chat -->|"question + mode"| API
  Search -->|"HTTPS: hybrid search function"| RPC
  Search -->|"embed question"| Gemini
  Ask -->|"structured answer request"| Gemini
```

The articles are bundled into the site at build time from `content/articles/*.md`. Reading articles, searching and using the calculators all work without calling the API.

## How a question gets answered

```mermaid
sequenceDiagram
  participant S as Student
  participant C as Chat (browser)
  participant A as API (ask.ts)
  participant G as Gemini
  participant D as Supabase

  S->>C: Types a question (Answer or Tutor mode)
  C->>A: POST /api/ask
  A->>G: Embed the question
  A->>D: Hybrid search: articles and official-page library
  D-->>A: Best passages and link-only matches
  Note over A: Articles first: library passages are used only<br/>if they match clearly better (LIBRARY_MARGIN 0.08)
  A->>G: Passages + rules (cite sources, no personal advice)
  G-->>A: Structured JSON: answer, passages used, kind
  A-->>C: Answer, citations, article cards, official links
  C->>S: Shows answer with disclaimer
  C->>C: Saves chat in localStorage
```

Answer kinds:

| Kind | When |
| --- | --- |
| `site` | Answered from the articles. Shows article cards. |
| `outside` | Answered from the official-page library. Labeled "Outside the site". |
| `refused` | Asks for personal financial, tax or investment advice. |
| `none` | Nothing relevant found. May still show a link to an official page. |

## Indexing (run ahead of time)

```mermaid
flowchart TD
  Articles["content/articles/*.md"] --> Ingest["npm run ingest<br/>server/scripts/ingest.ts"]
  Ingest -->|"split into passages"| Embed["Gemini embeddings<br/>gemini-embedding-001, 768 numbers"]

  Cited["Sources cited in the articles"] --> Lib["npm run ingest:sources<br/>server/scripts/ingest-sources.ts"]
  Extra["content/knowledge-sources.yaml<br/>extra .gov pages"] --> Lib
  Lib -->|"allowlist + robots.txt check"| Fetch["Fetch page<br/>server/fetch-page.ts"]
  Fetch -->|"split into passages"| Embed

  LinkOnly["content/further-reading.yaml<br/>sites that block automated access"] -->|"only a written description"| Lib

  Embed --> DB[("Supabase<br/>chunks, source_chunks, reading_links")]
```

## Where things live

| Path | What it holds |
| --- | --- |
| `content/` | Articles, the extra official pages, link-only pages, style guide |
| `src/pages/` | One file per route: Home, Topics, Article, Search, Ask, About, Sources, 404 |
| `src/components/` | Layout, header, footer, calculators, cards, art, comparison tables |
| `src/chat/` | Assistant panel, chat state, answer formatting |
| `src/content/` | Article loading, topics, comparisons, allowlist, local search, calculator math |
| `src/styles/` | Design tokens, layout, components, motion (light and dark) |
| `src/worker.ts` | Webflow Cloud entry: `/api/*` goes to the API, everything else to the built site |
| `server/api.ts` | Routes: `/api/health`, `/api/search`, `/api/ask`, `/api/rewrite`, input checks, per-visitor limit |
| `server/ask.ts` | Answer pipeline and rules |
| `server/rewrite.ts` | The Rewrite button: turns a long question into a clear one for the student to check |
| `server/search.ts` | Hybrid search (vector + full-text, combined ranking) |
| `server/gemini.ts`, `embed.ts` | Gemini calls, with a backup chat model and retry on rate limits |
| `server/rpc.ts` | Calls the database's read functions: over HTTPS in the worker, directly from local scripts |
| `server/db.ts`, `schema.sql` | Direct connection (scripts only), tables and read functions |
| `server/scripts/` | Database setup, ingest, evaluations, page checks |
| `wrangler.json`, `webflow.json` | Webflow Cloud (Cloudflare Workers) settings |

## Privacy and limits

- Questions are never written to server logs, and chat history stays in the student's browser.
- Keys are stored only in `.env` locally and as secret environment variables in Webflow. The worker uses `SUPABASE_SECRET_KEY` and `GEMINI_API_KEY`; the scripts use `DATABASE_URL`. None of them reach the browser.
- The read functions can only be run with the Supabase secret key. The public keys can't call them, and row level security keeps the tables private.
- `/api/ask` and `/api/rewrite` share a limit of about 15 requests per minute per visitor, matching Gemini's free tier. The count is kept per worker instance, so it's a soft limit.
- Webflow Cloud ends a request after 20 seconds, so Gemini retries share a 17-second budget (`server/gemini.ts`).
