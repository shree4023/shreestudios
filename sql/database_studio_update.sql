-- SHREE STUDIO: rename student daily bill tables to studio daily bill tables. Run once.
DO $$ BEGIN
  IF to_regclass('public.student_daily_bills') IS NOT NULL AND to_regclass('public.studio_daily_bills') IS NULL THEN ALTER TABLE public.student_daily_bills RENAME TO studio_daily_bills; END IF;
  IF to_regclass('public.student_daily_bill_items') IS NOT NULL AND to_regclass('public.studio_daily_bill_items') IS NULL THEN ALTER TABLE public.student_daily_bill_items RENAME TO studio_daily_bill_items; END IF;
END $$;
CREATE TABLE IF NOT EXISTS public.studio_daily_bills (id uuid primary key default gen_random_uuid(),bill_no text not null unique,bill_date date not null default current_date,party_id uuid references public.parties(id) on delete set null,client_name text,contact_number text,address text,work_ref text,subtotal_amount numeric(12,2) not null default 0,discount_amount numeric(12,2) not null default 0,net_amount numeric(12,2) not null default 0,advance_amount numeric(12,2) not null default 0,balance_amount numeric(12,2) not null default 0,payment_mode text not null default 'Cash',notes text,created_at timestamptz not null default now());
CREATE TABLE IF NOT EXISTS public.studio_daily_bill_items (id uuid primary key default gen_random_uuid(),bill_id uuid not null references public.studio_daily_bills(id) on delete cascade,item_id uuid references public.items(id) on delete set null,item_name text not null,qty numeric(12,2) not null default 1,rate numeric(12,2) not null default 0,amount numeric(12,2) not null default 0,created_at timestamptz not null default now());
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS bill_id uuid;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='receipts_bill_id_fkey') THEN ALTER TABLE public.receipts ADD CONSTRAINT receipts_bill_id_fkey FOREIGN KEY (bill_id) REFERENCES public.studio_daily_bills(id) ON DELETE SET NULL; END IF; END $$;
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS event_id uuid references public.events(id) on delete set null;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS advance_amount numeric(12,2) not null default 0;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS remaining_amount numeric(12,2) not null default 0;
CREATE INDEX IF NOT EXISTS idx_studio_daily_bills_date ON public.studio_daily_bills(bill_date desc); CREATE INDEX IF NOT EXISTS idx_studio_daily_bill_items_bill ON public.studio_daily_bill_items(bill_id); CREATE INDEX IF NOT EXISTS idx_receipt_bill ON public.receipts(bill_id);
ALTER TABLE public.studio_daily_bills ENABLE ROW LEVEL SECURITY; ALTER TABLE public.studio_daily_bill_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS admin_all_studio_daily_bills ON public.studio_daily_bills; CREATE POLICY admin_all_studio_daily_bills ON public.studio_daily_bills FOR ALL TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS admin_all_studio_daily_bill_items ON public.studio_daily_bill_items; CREATE POLICY admin_all_studio_daily_bill_items ON public.studio_daily_bill_items FOR ALL TO authenticated USING (true) WITH CHECK (true);


-- V10: Daily Collection — one consolidated income entry per studio day
create table if not exists public.daily_collections (
 id uuid primary key default gen_random_uuid(),
 collection_date date not null unique,
 income_amount numeric(12,2) not null default 0 check (income_amount >= 0),
 notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists idx_daily_collections_date on public.daily_collections(collection_date desc);
alter table public.daily_collections add column if not exists income_amount numeric(12,2);
alter table public.daily_collections alter column income_amount set default 0;
alter table public.daily_collections enable row level security;
drop policy if exists admin_all_daily_collections on public.daily_collections;
create policy admin_all_daily_collections on public.daily_collections for all to authenticated using (true) with check (true);
