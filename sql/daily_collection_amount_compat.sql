-- SHREE STUDIO Daily Collection compatibility fix
-- The existing daily_collections table has a NOT NULL `amount` column.
-- The current app now writes BOTH amount and income_amount, so old and new schemas work together.

alter table public.daily_collections
  add column if not exists income_amount numeric(12,2);

-- Keep both columns synchronized for existing rows.
update public.daily_collections
set income_amount = coalesce(income_amount, amount, 0)
where income_amount is null;

update public.daily_collections
set amount = coalesce(amount, income_amount, 0)
where amount is null;

alter table public.daily_collections
  alter column amount set default 0;

alter table public.daily_collections
  alter column income_amount set default 0;

-- Reload Supabase/PostgREST schema cache.
notify pgrst, 'reload schema';
