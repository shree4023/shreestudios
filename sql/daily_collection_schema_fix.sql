-- SHREE STUDIO: Daily Collection schema repair
-- Run this once in Supabase SQL Editor if the table already existed with an older schema.

create table if not exists public.daily_collections (
  id uuid primary key default gen_random_uuid(),
  collection_date date not null,
  income_amount numeric(12,2) not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add missing columns without destroying existing daily collection data.
alter table public.daily_collections add column if not exists collection_date date;
alter table public.daily_collections add column if not exists income_amount numeric(12,2);
alter table public.daily_collections add column if not exists notes text;
alter table public.daily_collections add column if not exists created_at timestamptz default now();
alter table public.daily_collections add column if not exists updated_at timestamptz default now();

-- If an older build used an `amount` column, copy it into the new app column.
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='daily_collections' and column_name='amount') then
    execute 'update public.daily_collections set income_amount = coalesce(income_amount, amount, 0) where income_amount is null';
  end if;
end $$;

update public.daily_collections set income_amount=0 where income_amount is null;
update public.daily_collections set created_at=coalesce(created_at, now()) where created_at is null;
update public.daily_collections set updated_at=coalesce(updated_at, now()) where updated_at is null;

alter table public.daily_collections alter column income_amount set default 0;
alter table public.daily_collections alter column income_amount set not null;
alter table public.daily_collections alter column collection_date set not null;
alter table public.daily_collections alter column created_at set default now();
alter table public.daily_collections alter column updated_at set default now();

create unique index if not exists daily_collections_collection_date_uidx on public.daily_collections(collection_date);
create index if not exists idx_daily_collections_date on public.daily_collections(collection_date desc);

alter table public.daily_collections enable row level security;
drop policy if exists admin_all_daily_collections on public.daily_collections;
create policy admin_all_daily_collections on public.daily_collections for all to authenticated using (true) with check (true);

-- Refresh PostgREST/Supabase schema cache immediately.
notify pgrst, 'reload schema';
