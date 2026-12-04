-- Shared cache of museum API responses.
--
-- Every visitor's searches reach the museums from the same Supabase servers,
-- so bursts of traffic can trip a museum's bot protection (the Met and the
-- Art Institute of Chicago answer 403 for a while). Edge Functions keep
-- responses here so repeated searches and records are not fetched again,
-- serve the stored copy while a museum is blocking, and record a short
-- cool-down (key "cooldown:<museum>") so no function keeps knocking.
-- Only the Edge Functions (service role) can use the table.

create table if not exists public.upstream_cache (
  key text primary key check (length(key) <= 200),
  body jsonb not null,
  fetched_at timestamptz not null default now()
);

create index if not exists upstream_cache_fetched_at on public.upstream_cache (fetched_at);

alter table public.upstream_cache enable row level security;
revoke all on public.upstream_cache from anon, authenticated;
