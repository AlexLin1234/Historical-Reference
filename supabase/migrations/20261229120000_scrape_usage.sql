-- Daily count of pages read through the firecrawl-scrape function. The
-- in-memory limit resets whenever a function instance starts, so this table
-- is what protects the Firecrawl credit. Only the service role uses it.
create table if not exists public.scrape_usage (
  day date not null default current_date,
  -- 'all' for the site-wide total, else a hash of the caller's address.
  caller text not null check (length(caller) <= 80),
  count integer not null default 0,
  primary key (day, caller)
);

alter table public.scrape_usage enable row level security;
revoke all on public.scrape_usage from anon, authenticated;

-- Count one read and say whether it is within both caps. Rows older than a
-- week are removed as it goes.
create or replace function public.take_scrape_quota(p_caller text, p_per_caller integer, p_total integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  mine integer;
  everyone integer;
begin
  insert into scrape_usage (day, caller, count) values (current_date, p_caller, 1)
    on conflict (day, caller) do update set count = scrape_usage.count + 1
    returning count into mine;
  -- A caller over their own cap must not use up everyone else's.
  if mine > p_per_caller then
    return false;
  end if;
  insert into scrape_usage (day, caller, count) values (current_date, 'all', 1)
    on conflict (day, caller) do update set count = scrape_usage.count + 1
    returning count into everyone;
  if random() < 0.02 then
    delete from scrape_usage where day < current_date - 7;
  end if;
  return everyone <= p_total;
end;
$$;

revoke all on function public.take_scrape_quota(text, integer, integer) from public, anon, authenticated;
grant execute on function public.take_scrape_quota(text, integer, integer) to service_role;
