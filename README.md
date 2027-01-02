# Cents & Sensibility

Student finance site. Six articles, one per topic. Answers come from those articles first, then an allowlist. No accounts. Not personal advice.

**Live site:** https://cents-and-sensibility.webflow.io/

## Details

| Item | Value |
| --- | --- |
| Site name | Cents & Sensibility |
| Domain | https://cents-and-sensibility.webflow.io/ |
| About | Jia: computer science, finance and educational access |
| Contact | none; Instagram link planned (`instagramHref` in `src/site.ts`) |
| Photo | none |
| GitHub | https://github.com/j5513g/hackathon-project |
| Host | Webflow Cloud. One Cloudflare Worker (`src/worker.ts`, `wrangler.json`) serves the site and the API, and redeploys on every push to `main`. Keys (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`) are set as Webflow environment variables. |
| API | plain fetch handlers (`server/api.ts`); the worker reads Supabase over HTTPS (Data API functions in `server/schema.sql`) |
| Reading level | `standard` on all six. No `simple` variants yet. |
| Images | original SVGs in `src/components/Art.tsx` (cent coin logo, quill and coins hero, dividers); topic icons in `TopicIcon.tsx` |

## Corpus

| slug | topic | title |
| --- | --- | --- |
| what-is-a-budget | budgeting and saving | What is a budget, and why should I have one? |
| how-credit-works | credit and debt | How does credit work, and how do I pay off debt? |
| student-loans | student money | How do student loans work, and how much should I borrow? |
| paycheck-and-taxes | earning and taxes | What happens to my paycheck, and do I have to file taxes? |
| how-investing-works | investing | How does investing work, and where do I start? |
| money-scams | scams | How do I spot a money scam, and what do I do if I fall for one? |

Related links already in the text: student loans → budget, investing → budget. Other related pairs: credit ↔ student loans, paycheck ↔ budget, scams ↔ credit.

Style: `content/style-guide.md`. Source of truth: the six pages under the Notion plan.

## Six steps

1. **Content files.** Copy the six Notion articles into `content/articles/*.md` with frontmatter: `title`, `slug`, `topic`, `reading_level`, `summary`, `sources`, `related`. Keep each disclaimer. Confirm each has a `.gov` or `.edu` source (all six do).

2. **App shell.** Vite + React + TypeScript. Routes: `/`, `/topics`, `/articles/:slug`, `/search`, `/ask`, `/about`, `/sources`. Nav: Topics, Ask, Search, About. Footer: Sources, Disclaimer, GitHub (Instagram once it exists). Palette and fonts from the Notion doc (paper `#f5f1e8`, ink `#1c2b24`, accent `#2f7d5b`, highlight `#e9b44c`, Fraunces + Inter).

3. **Pages from local articles.** Home: headline “money questions, answered.”, search, compound-interest and loan calculators (compound default $10,000 at 5%, monthly, matching article 5), six topic cards, three featured cards (budget, credit, scams), trust strip under the nav (home only), Ask band. Comparison tables (credit vs debit, federal vs private loan, saving vs investing) sit on the matching article pages. Topics: filter by the six topics. Article page: title, reading time, summary, body, sources, related, “ask about this article.”

4. **Retrieval API.** (Built with Fastify; now plain fetch handlers in a Webflow Cloud worker.) Supabase Postgres + pgvector + full-text. Chunk and embed with Gemini. Hybrid search must put the right article in the top 3. Chat history stays in the browser.

5. **Answer and tutor modes.** If the articles don't answer it, answer from a pre-built library of official pages (RAG, no live browsing): every allowlisted source cited under the articles plus `content/knowledge-sources.yaml`, fetched, chunked and embedded by `npm run ingest:sources`. Label those answers “outside the site.” Every answer: disclaimer, citations, article cards when a site article was used. Refuse personalized financial, tax, or investment advice. Slide-out panel on every page plus `/ask`. **Dark mode:** follows the system setting, with a toggle in the nav saved in `localStorage`. Build it from the existing CSS color tokens (swap paper/ink, lighten accent and highlight to pass WCAG AA), and set it before first paint so the page doesn't flash.

6. **Check and demo.** 12–18 questions (2–3 per article) with an expected article. Record hit rate and whether citations match. Fix the worst misses. Check every page in light and dark mode. Deploy (done: live on Webflow Cloud). Demo script: question the site can answer from an article, then one that falls back to an allowlisted source, then the “not personal advice” limit. About three minutes. Results: `docs/eval-results.md`. Script: `docs/demo-script.md`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Run the site and the API locally, in the same runtime Webflow Cloud uses |
| `npm run db:setup` | Create or update the tables and the read functions the site calls |
| `npm run ingest` | Reload the articles into the database. Run after editing an article. |
| `npm run ingest:sources` | Rebuild the assistant's library (article sources plus `content/knowledge-sources.yaml`) and the link-only list (`content/further-reading.yaml`). Skips unchanged pages. |
| `npm run eval:search` | 18 questions: does search find the right article? |
| `npm run eval:ask -- articles` | The same 18 through the assistant: does it cite the right article? |
| `npm run eval:ask` | Outside sources, refusals and off-topic questions |
| `npm run eval:ask -- long` | 12 long, chatty questions as students type them (`-- long-rewrite` runs them through the Rewrite button first) |
| `npm run check:pages` | Are the library's pages still online? |
| `npm test` | Allowlist and citation checks |
| `npm run build` + `npm run preview` | Build and run the production version locally |
