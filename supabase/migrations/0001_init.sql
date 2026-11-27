-- Paginly core schema. Run once in the Supabase SQL editor (or via the CLI).
-- Multi-tenant: every business is a row in `tenants`; documents and vectors hang off it.

create extension if not exists vector with schema extensions;

-- Tenants: one row per business (permanent) or per "try your own PDF" trial (temporary)
create table tenants (
  id              uuid primary key default gen_random_uuid(),
  slug            text unique not null check (slug ~ '^[a-z0-9-]{3,40}$'),
  widget_key      text unique not null
                  default ('wk_' || replace(gen_random_uuid()::text, '-', '')),
  kind            text not null default 'permanent'
                  check (kind in ('permanent', 'temporary')),
  name            text not null check (char_length(name) between 1 and 80),
  brand_color     text not null default '#0F766E'
                  check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  welcome_message text not null default 'Hi! Ask me anything about our business.'
                  check (char_length(welcome_message) <= 300),
  fallback_text   text not null default 'I do not know. That is not in our documents. Please contact us directly.'
                  check (char_length(fallback_text) <= 300),
  expires_at      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check ((kind = 'temporary') = (expires_at is not null))
);
create index tenants_expires_idx on tenants (expires_at) where expires_at is not null;

-- Documents: one row per uploaded PDF
create table documents (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants(id) on delete cascade,
  filename     text not null,
  storage_path text not null,           -- '<tenant_id>/<document_id>.pdf'
  byte_size    int,
  page_count   int,
  status       text not null default 'pending'
               check (status in ('pending', 'processing', 'ready', 'failed')),
  error        text,
  created_at   timestamptz not null default now()
);
create index documents_tenant_idx on documents (tenant_id);

-- Chunks: text pieces with vectors. tenant_id is copied here so searches filter fast.
create table chunks (
  id          bigint generated always as identity primary key,
  tenant_id   uuid not null references tenants(id) on delete cascade,
  document_id uuid not null references documents(id) on delete cascade,
  page        int  not null,
  chunk_index int  not null,
  content     text not null,
  embedding   extensions.vector(768) not null,
  created_at  timestamptz not null default now()
);
create index chunks_tenant_idx    on chunks (tenant_id);
create index chunks_document_idx  on chunks (document_id);
create index chunks_embedding_idx on chunks
  using hnsw (embedding extensions.vector_cosine_ops);

-- Rate limits: one row per (hashed IP, day, kind). The 'global' ip_hash row is the daily kill switch.
create table rate_limits (
  ip_hash text not null,
  day     date not null default current_date,
  kind    text not null,                -- 'message' | 'upload' | 'admin_login'
  hits    int  not null default 0,
  primary key (ip_hash, day, kind)
);

-- Atomic counter: increments only while under the limit, no race between parallel requests
create or replace function increment_usage(p_ip_hash text, p_kind text, p_limit int)
returns table (allowed boolean, used int)
language plpgsql
set search_path = public
as $$
declare v_hits int;
begin
  insert into rate_limits as r (ip_hash, day, kind, hits)
  values (p_ip_hash, current_date, p_kind, 1)
  on conflict (ip_hash, day, kind)
    do update set hits = r.hits + 1 where r.hits < p_limit
  returning r.hits into v_hits;

  if v_hits is null then   -- the conflict update was skipped: already at the limit
    select r.hits into v_hits from rate_limits r
     where r.ip_hash = p_ip_hash and r.day = current_date and r.kind = p_kind;
    return query select false, v_hits;
    return;
  end if;
  return query select true, v_hits;
end $$;

-- Vector search scoped to one tenant
create or replace function match_chunks(
  p_tenant_id uuid, p_embedding extensions.vector(768), p_k int default 6)
returns table (chunk_id bigint, document_id uuid, filename text,
               page int, content text, similarity float)
language plpgsql
set search_path = public, extensions
as $$
begin
  -- keeps HNSW returning enough rows when the tenant filter drops many candidates
  perform set_config('hnsw.iterative_scan', 'relaxed_order', true);
  return query
  select t.chunk_id, t.document_id, t.filename, t.page, t.content, t.similarity
  from (
    select c.id as chunk_id, c.document_id, d.filename, c.page, c.content,
           (1 - (c.embedding <=> p_embedding))::float as similarity
      from chunks c
      join documents d on d.id = c.document_id
     where c.tenant_id = p_tenant_id and d.status = 'ready'
     order by c.embedding <=> p_embedding
     limit p_k
  ) t
  order by t.similarity desc;
end $$;

-- Lock everything: only the server (service role key) touches data.
alter table tenants     enable row level security;
alter table documents   enable row level security;
alter table chunks      enable row level security;
alter table rate_limits enable row level security;
revoke all on tenants, documents, chunks, rate_limits from anon, authenticated;
revoke execute on function increment_usage(text, text, int) from public, anon, authenticated;
revoke execute on function match_chunks(uuid, extensions.vector, int) from public, anon, authenticated;
grant  execute on function increment_usage(text, text, int) to service_role;
grant  execute on function match_chunks(uuid, extensions.vector, int) to service_role;

-- Private bucket. Supabase itself enforces the 5 MB and PDF-only limits at upload time.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;
