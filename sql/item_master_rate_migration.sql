-- SHREE STUDIO: Item Master default rate
-- Run once in Supabase SQL Editor. Existing item records remain unchanged.
alter table public.items
  add column if not exists rate numeric(12,2) not null default 0;

comment on column public.items.rate is
  'Default master rate. Invoice, Studio Bill and Quotation can override this per line without changing the master rate.';
