-- SHREE STUDIO ADMIN — FINAL PRODUCTION CLEANUP V11
-- Run once in Supabase SQL Editor after the updated application files.
-- Safe/idempotent where practical. Review your backup before destructive DROP statements.

begin;

-- ============================================================
-- 1) DAILY COLLECTION — canonical field = amount
-- ============================================================
create table if not exists public.daily_collections (
  id uuid primary key default gen_random_uuid(),
  collection_date date not null unique,
  amount numeric(12,2) not null default 0 check (amount >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.daily_collections add column if not exists amount numeric(12,2);
alter table public.daily_collections add column if not exists income_amount numeric(12,2);
alter table public.daily_collections add column if not exists collection_date date;
alter table public.daily_collections add column if not exists notes text;
alter table public.daily_collections add column if not exists created_at timestamptz default now();
alter table public.daily_collections add column if not exists updated_at timestamptz default now();

update public.daily_collections
set amount = coalesce(amount, income_amount, 0)
where amount is null;

alter table public.daily_collections alter column amount set default 0;
alter table public.daily_collections alter column amount set not null;
alter table public.daily_collections drop column if exists income_amount;
create index if not exists idx_daily_collections_date on public.daily_collections(collection_date desc);

alter table public.daily_collections enable row level security;
drop policy if exists admin_all_daily_collections on public.daily_collections;
create policy admin_all_daily_collections on public.daily_collections
for all to authenticated using (true) with check (true);

-- ============================================================
-- 2) PHOTO PLACEMENT — Event Master is the Portfolio source
-- ============================================================
-- The application now uses Event Master directly for Portfolio placement.
drop table if exists public.photo_portfolio_master cascade;

alter table public.photo_service_master add column if not exists description text;
create unique index if not exists photo_service_master_name_lower_uidx
  on public.photo_service_master(lower(btrim(name)));

-- ============================================================
-- 3) PERFORMANCE INDEXES
-- ============================================================
create index if not exists idx_invoices_date on public.invoices(invoice_date desc);
create index if not exists idx_invoices_party on public.invoices(party_id);
create index if not exists idx_invoices_event on public.invoices(event_id);
create index if not exists idx_invoice_items_invoice on public.invoice_items(invoice_id);
create index if not exists idx_receipts_date on public.receipts(receipt_date desc);
create index if not exists idx_receipts_party on public.receipts(party_id);
create index if not exists idx_receipts_invoice on public.receipts(invoice_id);
create index if not exists idx_receipts_bill on public.receipts(bill_id);
create index if not exists idx_quotation_items_quotation on public.quotation_items(quotation_id);
create index if not exists idx_website_enquiries_created on public.website_enquiries(created_at desc);
create index if not exists idx_website_photos_placement on public.website_photos(placement_type,placement_id);
create index if not exists idx_studio_daily_bills_date on public.studio_daily_bills(bill_date desc);
create index if not exists idx_studio_daily_bill_items_bill on public.studio_daily_bill_items(bill_id);

-- ============================================================
-- 4) RETIRED SHOOT MANAGEMENT OBJECTS
-- ============================================================
drop table if exists public.sm_equipment_checklist cascade;
drop table if exists public.sm_equipment cascade;
drop table if exists public.sm_daily_work cascade;

-- Invoice-linked Shoot Management records must follow invoice deletion.
alter table public.sm_shoots drop constraint if exists sm_shoots_invoice_id_fkey;
alter table public.sm_shoots
  add constraint sm_shoots_invoice_id_fkey
  foreign key (invoice_id) references public.invoices(id) on delete cascade;


-- ============================================================
-- 5) TRANSACTION-SAFE INVOICE + ITEMS SAVE
-- ============================================================
create or replace function public.save_invoice_with_items(
  p_invoice_id uuid,
  p_invoice jsonb,
  p_items jsonb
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
  end if;

  -- total_amount is a GENERATED ALWAYS column (qty * rate).
  -- Never insert a value into it; PostgreSQL calculates it automatically.
  insert into public.invoice_items(invoice_id,item_id,item_name,description,qty,rate)
  select v_id,nullif(x->>'item_id','')::uuid,x->>'item_name',x->>'description',
         coalesce((x->>'qty')::numeric,0),coalesce((x->>'rate')::numeric,0)
  from jsonb_array_elements(coalesce(p_items,'[]'::jsonb)) x;

  return (select i from public.invoices i where i.id=v_id);
end;
$$;

grant execute on function public.save_invoice_with_items(uuid,jsonb,jsonb) to authenticated;

-- ============================================================
-- 6) ACTIVITY LOG / ADMIN AUDIT TRAIL
-- ============================================================
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  entity text,
  entity_id uuid,
  details text,
  user_email text,
  created_at timestamptz not null default now()
);
create index if not exists idx_activity_logs_created on public.activity_logs(created_at desc);
create index if not exists idx_activity_logs_entity on public.activity_logs(entity,entity_id);
alter table public.activity_logs enable row level security;
drop policy if exists admin_all_activity_logs on public.activity_logs;
create policy admin_all_activity_logs on public.activity_logs
for all to authenticated using (true) with check (true);

-- ============================================================
-- 7) TRANSACTION-SAFE INVOICE -> EVENT SHOOT SYNC
-- ============================================================
create or replace function public.sm_sync_invoice_to_shoot()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
declare
  v_client text; v_event text; v_shoot_id uuid; v_status text;
begin
  if tg_op='DELETE' then
    delete from public.sm_shoots where invoice_id=old.id;
    return old;
  end if;
  select party_name into v_client from public.parties where id=new.party_id;
  select event_name into v_event from public.events where id=new.event_id;
  v_status:=case when lower(coalesce(new.status,'')) in ('cancelled','canceled','void') then 'Cancelled' else 'Confirmed' end;
  insert into public.sm_shoots(
    shoot_kind,invoice_id,invoice_no,client_name,mobile,shoot_title,shoot_category,
    shoot_date,end_date,location,invoice_amount,status,notes,event_details
  ) values(
    'event',new.id,new.invoice_no,coalesce(v_client,'Client'),
    (select contact_number from public.parties where id=new.party_id),coalesce(v_event,'Event'),coalesce(v_event,'Other'),
    coalesce(new.start_date,new.invoice_date),coalesce(new.end_date,new.start_date,new.invoice_date),new.location,
    coalesce(new.grand_total,0),v_status,new.notes,new.notes
  )
  on conflict(invoice_id) do update set
    invoice_no=excluded.invoice_no,client_name=excluded.client_name,mobile=excluded.mobile,
    shoot_title=excluded.shoot_title,shoot_category=excluded.shoot_category,shoot_date=excluded.shoot_date,
    end_date=excluded.end_date,location=excluded.location,invoice_amount=excluded.invoice_amount,
    status=case when excluded.status='Cancelled' then 'Cancelled' when public.sm_shoots.status='Cancelled' then 'Confirmed' else public.sm_shoots.status end,
    notes=excluded.notes,event_details=excluded.event_details
  returning id into v_shoot_id;

  delete from public.sm_sessions ss
  where ss.shoot_id=v_shoot_id and ss.session_name like '% Session'
    and ss.session_date not between coalesce(new.start_date,new.invoice_date)
    and coalesce(new.end_date,new.start_date,new.invoice_date)
    and not exists(select 1 from public.sm_team tm where tm.session_id=ss.id);

  insert into public.sm_sessions(shoot_id,session_date,session_name,location,status)
  select v_shoot_id,gs.session_date::date,coalesce(v_event,'Event')||' Session',new.location,v_status
  from generate_series(
    coalesce(new.start_date,new.invoice_date)::timestamp,
    coalesce(new.end_date,new.start_date,new.invoice_date)::timestamp,
    interval '1 day'
  ) gs(session_date)
  on conflict(shoot_id,session_date,session_name)
  do update set location=excluded.location,status=excluded.status;
  return new;
end;
$$;

drop trigger if exists sm_invoice_sync on public.invoices;
create trigger sm_invoice_sync after insert or update or delete on public.invoices
for each row execute function public.sm_sync_invoice_to_shoot();
grant execute on function public.sm_sync_invoice_to_shoot() to authenticated;

-- Additional lookup indexes used by Global Search, Client 360 and billing screens.
create index if not exists idx_parties_name_lower on public.parties(lower(btrim(party_name)));
create index if not exists idx_events_name_lower on public.events(lower(btrim(event_name)));
create index if not exists idx_invoices_invoice_no_lower on public.invoices(lower(btrim(invoice_no)));
create index if not exists idx_studio_daily_bills_bill_no_lower on public.studio_daily_bills(lower(btrim(bill_no)));
create index if not exists idx_receipts_receipt_no_lower on public.receipts(lower(btrim(receipt_no)));
create index if not exists idx_sm_shoots_shoot_date on public.sm_shoots(shoot_date);
create index if not exists idx_sm_shoots_party on public.sm_shoots(party_id);
create index if not exists idx_sm_shoots_invoice on public.sm_shoots(invoice_id);
commit;
