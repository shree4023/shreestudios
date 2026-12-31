-- SHREE STUDIO: Multiple event rows per invoice
-- Run this migration once in Supabase SQL Editor before using the updated invoice form.
-- Existing invoices remain compatible through the legacy invoices.event_id/start_date/end_date/location columns.

begin;

create table if not exists public.invoice_events (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  event_date date not null,
  event_name text not null,
  reporting_time time without time zone,
  location text,
  sort_order integer not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists idx_invoice_events_invoice_order
  on public.invoice_events(invoice_id, sort_order, event_date);

alter table public.invoice_events enable row level security;
drop policy if exists admin_all_invoice_events on public.invoice_events;
create policy admin_all_invoice_events on public.invoice_events
  for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.invoice_events to authenticated;

-- Atomic invoice + item + event save. The previous 3-argument function is retained
-- so older deployed app versions can continue to work during rollout.
create or replace function public.save_invoice_with_items_and_events(
  p_invoice_id uuid,
  p_invoice jsonb,
  p_items jsonb,
  p_events jsonb
) returns public.invoices
language plpgsql
security definer
set search_path=public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_invoice_id is null then
    insert into public.invoices(
      invoice_no,invoice_date,party_id,event_id,start_date,end_date,location,
      subtotal,discount_amount,advance_amount,remaining_amount,payment_mode,
      grand_total,bank_id,qr_id,notes,status
    ) values (
      p_invoice->>'invoice_no',(p_invoice->>'invoice_date')::date,(p_invoice->>'party_id')::uuid,
      nullif(p_invoice->>'event_id','')::uuid,nullif(p_invoice->>'start_date','')::date,
      nullif(p_invoice->>'end_date','')::date,p_invoice->>'location',
      coalesce((p_invoice->>'subtotal')::numeric,0),coalesce((p_invoice->>'discount_amount')::numeric,0),
      coalesce((p_invoice->>'advance_amount')::numeric,0),coalesce((p_invoice->>'remaining_amount')::numeric,0),
      coalesce(p_invoice->>'payment_mode','Cash'),coalesce((p_invoice->>'grand_total')::numeric,0),
      nullif(p_invoice->>'bank_id','')::uuid,nullif(p_invoice->>'qr_id','')::uuid,p_invoice->>'notes',p_invoice->>'status'
    ) returning id into v_id;
  else
    update public.invoices set
      invoice_no=p_invoice->>'invoice_no',invoice_date=(p_invoice->>'invoice_date')::date,
      party_id=(p_invoice->>'party_id')::uuid,event_id=nullif(p_invoice->>'event_id','')::uuid,
      start_date=nullif(p_invoice->>'start_date','')::date,end_date=nullif(p_invoice->>'end_date','')::date,
      location=p_invoice->>'location',subtotal=coalesce((p_invoice->>'subtotal')::numeric,0),
      discount_amount=coalesce((p_invoice->>'discount_amount')::numeric,0),advance_amount=coalesce((p_invoice->>'advance_amount')::numeric,0),
      remaining_amount=coalesce((p_invoice->>'remaining_amount')::numeric,0),payment_mode=coalesce(p_invoice->>'payment_mode','Cash'),
      grand_total=coalesce((p_invoice->>'grand_total')::numeric,0),bank_id=nullif(p_invoice->>'bank_id','')::uuid,
      qr_id=nullif(p_invoice->>'qr_id','')::uuid,notes=p_invoice->>'notes',status=p_invoice->>'status'
    where id=p_invoice_id returning id into v_id;
    if v_id is null then raise exception 'Invoice record not found'; end if;
    delete from public.invoice_items where invoice_id=v_id;
    delete from public.invoice_events where invoice_id=v_id;
  end if;

  insert into public.invoice_items(invoice_id,item_id,item_name,description,qty,rate)
  select v_id,nullif(x->>'item_id','')::uuid,x->>'item_name',x->>'description',
         coalesce((x->>'qty')::numeric,0),coalesce((x->>'rate')::numeric,0)
  from jsonb_array_elements(coalesce(p_items,'[]'::jsonb)) x;

  insert into public.invoice_events(invoice_id,event_date,event_name,reporting_time,location,sort_order)
  select v_id,(x->>'event_date')::date,x->>'event_name',
         nullif(x->>'reporting_time','')::time,nullif(x->>'location',''),
         coalesce((x->>'sort_order')::integer, ordinality::integer)
  from jsonb_array_elements(coalesce(p_events,'[]'::jsonb)) with ordinality as t(x,ordinality);

  return (select i from public.invoices i where i.id=v_id);
end;
$$;

grant execute on function public.save_invoice_with_items_and_events(uuid,jsonb,jsonb,jsonb) to authenticated;

commit;
