-- Short links for shared kits.
--
-- A kit link normally carries the whole kit in its #fragment and nothing is
-- stored. Large kits make links some apps cut off, so the sender can choose
-- to store the same compressed payload here and share a short id instead.
-- Rows are written and read only through the kit-links Edge Function (service
-- role); no client role can touch the table directly.

create table if not exists public.shared_kits (
  id text primary key check (id ~ '^[A-Za-z0-9]{12}$'),
  payload text not null check (length(payload) <= 200000),
  created_at timestamptz not null default now()
);

alter table public.shared_kits enable row level security;
revoke all on public.shared_kits from anon, authenticated;
