-- Applied by `npm run db:setup`. Safe to run more than once.
create extension if not exists vector;

create table if not exists articles (
  slug text primary key,
  title text not null,
  topic text not null,
  summary text not null,
  reading_level text not null
);

create table if not exists chunks (
  id bigserial primary key,
  article_slug text not null references articles (slug) on delete cascade,
  chunk_index int not null,
  title text not null,
  content text not null,
  embedding vector(768) not null,
  fts tsvector generated always as (
    setweight(to_tsvector('english', title), 'A') ||
    setweight(to_tsvector('english', content), 'B')
  ) stored,
  unique (article_slug, chunk_index)
);

create index if not exists chunks_embedding_idx on chunks using hnsw (embedding vector_cosine_ops);
create index if not exists chunks_fts_idx on chunks using gin (fts);

-- The assistant's library: official pages, fetched and chunked by
-- `npm run ingest:sources`.
create table if not exists sources (
  url text primary key,
  title text not null,
  content_hash text not null,
  fetched_at timestamptz not null default now()
);

create table if not exists source_chunks (
  id bigserial primary key,
  source_url text not null references sources (url) on delete cascade,
  chunk_index int not null,
  title text not null,
  content text not null,
  embedding vector(768) not null,
  fts tsvector generated always as (
    setweight(to_tsvector('english', title), 'A') ||
    setweight(to_tsvector('english', content), 'B')
  ) stored,
  unique (source_url, chunk_index)
);

create index if not exists source_chunks_embedding_idx on source_chunks using hnsw (embedding vector_cosine_ops);
create index if not exists source_chunks_fts_idx on source_chunks using gin (fts);

-- Link-only pages (content/further-reading.yaml). Only our own description is
-- embedded; the pages themselves are never fetched.
create table if not exists reading_links (
  url text primary key,
  title text not null,
  about text not null,
  embedding vector(768) not null
);

-- The API connects with the database owner role. Keep these tables out of
-- Supabase's public REST API.
alter table articles enable row level security;
alter table chunks enable row level security;
alter table sources enable row level security;
alter table source_chunks enable row level security;
alter table reading_links enable row level security;

-- Read functions for the website. The Webflow Cloud worker can't open a direct
-- Postgres connection, so it calls these over HTTPS through Supabase's Data API
-- (/rest/v1/rpc/...) with the secret key. Only that key (service_role) may run
-- them; the public keys can't.

-- Hybrid search: reciprocal rank fusion of full-text and vector rankings.
-- Full-text ORs the query words, so natural questions still match.
create or replace function search_article_chunks(
  query text, embedding vector, candidates int, rrf_k int, fts_weight float8, sem_weight float8
) returns table (slug text, title text, content text, similarity float8, score float8)
language sql stable set search_path = public, extensions as $$
  with q as (
    select to_tsquery('english', replace(plainto_tsquery('english', query)::text, '&', '|')) as tsq
  ),
  fts as (
    select c.id, row_number() over (order by ts_rank_cd(c.fts, q.tsq) desc) as rank
    from chunks c, q where c.fts @@ q.tsq
    order by rank limit candidates
  ),
  sem as (
    select c.id, row_number() over (order by c.embedding <=> search_article_chunks.embedding) as rank
    from chunks c
    order by c.embedding <=> search_article_chunks.embedding limit candidates
  )
  select c.article_slug, c.title, c.content,
         1 - (c.embedding <=> search_article_chunks.embedding),
         coalesce(1.0 / (rrf_k + fts.rank), 0) * fts_weight + coalesce(1.0 / (rrf_k + sem.rank), 0) * sem_weight
  from fts
  full outer join sem on fts.id = sem.id
  join chunks c on c.id = coalesce(fts.id, sem.id)
  order by 5 desc
  limit candidates
$$;

-- The same over the library of official pages. "slug" holds the page URL.
create or replace function search_source_chunks(
  query text, embedding vector, candidates int, rrf_k int, fts_weight float8, sem_weight float8
) returns table (slug text, title text, content text, similarity float8, score float8)
language sql stable set search_path = public, extensions as $$
  with q as (
    select to_tsquery('english', replace(plainto_tsquery('english', query)::text, '&', '|')) as tsq
  ),
  fts as (
    select c.id, row_number() over (order by ts_rank_cd(c.fts, q.tsq) desc) as rank
    from source_chunks c, q where c.fts @@ q.tsq
    order by rank limit candidates
  ),
  sem as (
    select c.id, row_number() over (order by c.embedding <=> search_source_chunks.embedding) as rank
    from source_chunks c
    order by c.embedding <=> search_source_chunks.embedding limit candidates
  )
  select c.source_url, c.title, c.content,
         1 - (c.embedding <=> search_source_chunks.embedding),
         coalesce(1.0 / (rrf_k + fts.rank), 0) * fts_weight + coalesce(1.0 / (rrf_k + sem.rank), 0) * sem_weight
  from fts
  full outer join sem on fts.id = sem.id
  join source_chunks c on c.id = coalesce(fts.id, sem.id)
  order by 5 desc
  limit candidates
$$;

create or replace function search_reading_links(embedding vector, max_links int)
returns table (url text, title text, similarity float8)
language sql stable set search_path = public, extensions as $$
  select r.url, r.title, 1 - (r.embedding <=> search_reading_links.embedding)
  from reading_links r
  order by r.embedding <=> search_reading_links.embedding
  limit max_links
$$;

create or replace function article_meta()
returns table (slug text, topic text, summary text)
language sql stable set search_path = public as $$
  select a.slug, a.topic, a.summary from articles a
$$;

create or replace function article_chunks(article text)
returns table (slug text, title text, content text)
language sql stable set search_path = public as $$
  select c.article_slug, c.title, c.content from chunks c
  where c.article_slug = article order by c.chunk_index
$$;

create or replace function chunk_count()
returns int
language sql stable set search_path = public as $$
  select count(*)::int from chunks
$$;

do $$
declare fn text;
begin
  foreach fn in array array[
    'search_article_chunks(text, vector, int, int, float8, float8)',
    'search_source_chunks(text, vector, int, int, float8, float8)',
    'search_reading_links(vector, int)',
    'article_meta()',
    'article_chunks(text)',
    'chunk_count()'
  ] loop
    execute format('revoke all on function %s from public', fn);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function %s from anon, authenticated', fn);
    end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function %s to service_role', fn);
    end if;
  end loop;
end $$;
