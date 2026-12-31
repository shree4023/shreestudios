-- SHREE STUDIO V10: Event Profit + Receive Amount for Invoice/Studio Bill
-- Run this once in Supabase SQL Editor before using the new Receive Amount / Event Profit features.

alter table public.expenses
  add column if not exists event_id uuid references public.events(id) on delete set null;

alter table public.receipts
  add column if not exists bill_id uuid references public.studio_daily_bills(id) on delete set null;

create index if not exists idx_expenses_event on public.expenses(event_id);
create index if not exists idx_receipt_bill on public.receipts(bill_id);

-- Existing RLS policy already covers these tables in the project schema.
