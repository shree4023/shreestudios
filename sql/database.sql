-- SHREE STUDIO COMPLETE SUPABASE SCHEMA / RUN IN SQL EDITOR
create extension if not exists pgcrypto;

create table if not exists public.parties(id uuid primary key default gen_random_uuid(),party_code text unique,party_name text not null,contact_number text,address text,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.items(id uuid primary key default gen_random_uuid(),item_code text unique,item_name text not null,description text,rate numeric(12,2) not null default 0,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.banks(id uuid primary key default gen_random_uuid(),bank_code text unique,bank_name text not null,account_holder_name text,account_no text,ifsc_code text,branch_name text,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.qr_codes(id uuid primary key default gen_random_uuid(),qr_code text unique,upi_id text not null,qr_image_url text,active boolean not null default true,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.events(id uuid primary key default gen_random_uuid(),event_code text unique,event_name text not null,description text,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.quotations(id uuid primary key default gen_random_uuid(),quotation_no text not null unique,quotation_date date not null default current_date,party_id uuid references public.parties(id) on delete restrict,event_id uuid references public.events(id) on delete set null,start_date date,end_date date,subtotal numeric(12,2) not null default 0,grand_total numeric(12,2) not null default 0,status text not null default 'Draft',notes text,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.quotation_items(id uuid primary key default gen_random_uuid(),quotation_id uuid not null references public.quotations(id) on delete cascade,item_id uuid references public.items(id) on delete set null,item_name text not null,description text,qty numeric(12,2) not null default 1,rate numeric(12,2) not null default 0,total_amount numeric(12,2) generated always as (qty*rate) stored);
create table if not exists public.invoices(id uuid primary key default gen_random_uuid(),invoice_no text unique not null,invoice_date date not null default current_date,party_id uuid references public.parties(id) on delete restrict,event_id uuid references public.events(id) on delete set null,start_date date,end_date date,subtotal numeric(12,2) not null default 0,grand_total numeric(12,2) not null default 0,bank_id uuid references public.banks(id) on delete set null,qr_id uuid references public.qr_codes(id) on delete set null,notes text,status text default 'Pending',created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.invoice_items(id uuid primary key default gen_random_uuid(),invoice_id uuid not null references public.invoices(id) on delete cascade,item_id uuid references public.items(id) on delete set null,item_name text not null,description text,qty numeric(12,2) not null default 1,rate numeric(12,2) not null default 0,total_amount numeric(12,2) generated always as (qty*rate) stored);
create table if not exists public.receipts(id uuid primary key default gen_random_uuid(),receipt_no text not null unique,receipt_date date not null default current_date,party_id uuid references public.parties(id) on delete restrict,invoice_id uuid references public.invoices(id) on delete set null,received_amount numeric(12,2) not null default 0,payment_mode text not null default 'Cash',notes text,created_at timestamptz not null default now());
create table if not exists public.website_photos(id uuid primary key default gen_random_uuid(),photo_title text not null,placement text,image_url text,active boolean not null default true,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.home_banners(id uuid primary key default gen_random_uuid(),banner_title text not null,sub_title text,image_url text,active boolean not null default true,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.teasers(id uuid primary key default gen_random_uuid(),teaser_title text not null,youtube_link text,active boolean not null default true,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.packages(id uuid primary key default gen_random_uuid(),package_name text not null,price_text text,badge text,event_type text,display_order integer not null default 1,features text[] not null default '{}',active boolean not null default true,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.website_enquiries(id uuid primary key default gen_random_uuid(),client_name text not null,phone text,email text,event_start_date date,event_end_date date,event_name text,location text,message text,status text not null default 'New',created_at timestamptz not null default now());
create table if not exists public.website_settings(id uuid primary key default gen_random_uuid(),display_name text,role_title text,studio_name text,tagline text,primary_phone text,secondary_phone text,email text,office_address text,home_address text,instagram_url text,facebook_url text,youtube_url text,logo_url text,signature_url text,profile_photo_url text,about_us text,updated_at timestamptz not null default now());

-- Safe upgrades for databases created by earlier versions
alter table public.parties add column if not exists party_code text;
alter table public.parties add column if not exists party_name text;
alter table public.parties add column if not exists contact_number text;
alter table public.parties add column if not exists address text;
alter table public.items add column if not exists item_code text;
alter table public.items add column if not exists item_name text;
alter table public.items add column if not exists description text;
alter table public.items add column if not exists rate numeric(12,2) not null default 0;
alter table public.banks add column if not exists bank_code text;
alter table public.banks add column if not exists bank_name text;
alter table public.banks add column if not exists account_no text;
alter table public.banks add column if not exists ifsc_code text;
alter table public.banks add column if not exists branch_name text;
alter table public.qr_codes add column if not exists qr_code text;
alter table public.qr_codes add column if not exists upi_id text;
alter table public.qr_codes add column if not exists qr_image_url text;
alter table public.events add column if not exists event_code text;
alter table public.events add column if not exists event_name text;
alter table public.events add column if not exists description text;
alter table public.invoices add column if not exists bank_id uuid;
alter table public.invoices add column if not exists qr_id uuid;
alter table public.invoices add column if not exists notes text;
alter table public.invoice_items add column if not exists item_id uuid;
alter table public.website_photos add column if not exists placement text;
alter table public.website_photos add column if not exists image_url text;
alter table public.website_photos add column if not exists placement_type text;
alter table public.website_photos add column if not exists placement_id uuid;
alter table public.home_banners add column if not exists banner_title text;
alter table public.home_banners add column if not exists sub_title text;
alter table public.home_banners add column if not exists image_url text;
alter table public.teasers add column if not exists teaser_title text;
alter table public.teasers add column if not exists youtube_link text;
alter table public.packages add column if not exists package_name text;
alter table public.packages add column if not exists price_text text;
alter table public.packages add column if not exists badge text;
alter table public.packages add column if not exists event_type text;
alter table public.packages add column if not exists display_order integer default 1;
alter table public.packages add column if not exists features text[] default '{}';
alter table public.website_enquiries add column if not exists client_name text;
alter table public.website_enquiries add column if not exists phone text;
alter table public.website_enquiries add column if not exists email text;
alter table public.website_enquiries add column if not exists event_start_date date;
alter table public.website_enquiries add column if not exists event_end_date date;
alter table public.website_enquiries add column if not exists event_name text;
alter table public.website_enquiries add column if not exists location text;
alter table public.website_enquiries add column if not exists message text;

-- Remove the need to enter a Party ID manually. New parties become CN001, CN002...
create or replace function public.generate_party_code() returns trigger language plpgsql as $$
declare n integer;
begin
  if new.party_code is null or btrim(new.party_code)='' or new.party_code like 'Next ID%' then
    select coalesce(max((substring(party_code from 3))::integer),0)+1 into n from public.parties where party_code ~ '^CN[0-9]+$';
    new.party_code := 'CN'||lpad(n::text,3,'0');
  end if;
  return new;
end; $$;
drop trigger if exists trg_generate_party_code on public.parties;
create trigger trg_generate_party_code before insert on public.parties for each row execute function public.generate_party_code();

create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end; $$;
do $$ declare t text; begin foreach t in array array['parties','items','banks','qr_codes','events','quotations','invoices','website_photos','home_banners','teasers','packages','website_settings'] loop execute format('drop trigger if exists trg_%s_updated_at on public.%I',t,t); execute format('create trigger trg_%s_updated_at before update on public.%I for each row execute function public.set_updated_at()',t,t); end loop; end $$;

create index if not exists idx_invoice_party on public.invoices(party_id);create index if not exists idx_invoice_event on public.invoices(event_id);create index if not exists idx_invoice_items on public.invoice_items(invoice_id);create index if not exists idx_receipt_invoice on public.receipts(invoice_id);

insert into storage.buckets(id,name,public) values('studio-assets','studio-assets',true) on conflict(id) do update set public=true;

-- RLS: admin CRUD only for authenticated Supabase users.
do $$ declare t text; begin foreach t in array array['parties','items','banks','qr_codes','events','quotations','quotation_items','invoices','invoice_items','receipts','website_photos','home_banners','teasers','packages','website_enquiries','website_settings'] loop execute format('alter table public.%I enable row level security',t); execute format('drop policy if exists admin_all_%s on public.%I',t,t); execute format('create policy admin_all_%s on public.%I for all to authenticated using (true) with check (true)',t,t); end loop; end $$;
drop policy if exists public_read_photos on public.website_photos;create policy public_read_photos on public.website_photos for select to anon,authenticated using(active=true);
drop policy if exists public_read_banners on public.home_banners;create policy public_read_banners on public.home_banners for select to anon,authenticated using(active=true);
drop policy if exists public_read_teasers on public.teasers;create policy public_read_teasers on public.teasers for select to anon,authenticated using(active=true);
drop policy if exists public_read_packages on public.packages;create policy public_read_packages on public.packages for select to anon,authenticated using(active=true);
drop policy if exists public_read_settings on public.website_settings;create policy public_read_settings on public.website_settings for select to anon,authenticated using(true);

drop policy if exists public_read_assets on storage.objects;create policy public_read_assets on storage.objects for select to anon,authenticated using(bucket_id='studio-assets');
drop policy if exists admin_insert_assets on storage.objects;create policy admin_insert_assets on storage.objects for insert to authenticated with check(bucket_id='studio-assets');
drop policy if exists admin_update_assets on storage.objects;create policy admin_update_assets on storage.objects for update to authenticated using(bucket_id='studio-assets') with check(bucket_id='studio-assets');
drop policy if exists admin_delete_assets on storage.objects;create policy admin_delete_assets on storage.objects for delete to authenticated using(bucket_id='studio-assets');

insert into public.website_settings(studio_name,display_name) select 'Shree Studio','Shree Studio' where not exists(select 1 from public.website_settings);


-- V3: photo placement masters + invoice location
create table if not exists public.photo_portfolio_master(id uuid primary key default gen_random_uuid(),name text not null unique,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.photo_service_master(id uuid primary key default gen_random_uuid(),name text not null unique,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
alter table public.website_photos add column if not exists placement_type text;
alter table public.website_photos add column if not exists placement_id uuid;
alter table public.invoices add column if not exists location text;
alter table public.photo_portfolio_master enable row level security;
alter table public.photo_service_master enable row level security;
drop policy if exists admin_all_photo_portfolio_master on public.photo_portfolio_master;
create policy admin_all_photo_portfolio_master on public.photo_portfolio_master for all to authenticated using(true) with check(true);
drop policy if exists admin_all_photo_service_master on public.photo_service_master;
create policy admin_all_photo_service_master on public.photo_service_master for all to authenticated using(true) with check(true);
insert into public.photo_portfolio_master(name) values ('Wedding'),('Mehandi'),('Sangeet') on conflict(name) do nothing;
insert into public.photo_service_master(name) values ('Pre-wedding'),('Candid'),('Cinematic'),('Drone') on conflict(name) do nothing;


create table if not exists public.photo_service_master (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.photo_service_master add column if not exists description text;

alter table public.photo_service_master enable row level security;
drop policy if exists admin_all_photo_service_master on public.photo_service_master;
create policy admin_all_photo_service_master
  on public.photo_service_master
  for all to authenticated
  using (true) with check (true);

-- Safe migration for existing Supabase projects
alter table public.banks add column if not exists account_holder_name text;


-- V4: client reviews shown on public website and booking date blocks
create table if not exists public.client_reviews(id uuid primary key default gen_random_uuid(),client_name text not null,rating integer not null default 5 check(rating between 1 and 5),review_text text not null,event_name text,active boolean not null default true,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.blocked_dates(id uuid primary key default gen_random_uuid(),blocked_date date not null unique,reason text not null,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
alter table public.client_reviews enable row level security;
alter table public.blocked_dates enable row level security;
drop policy if exists admin_all_client_reviews on public.client_reviews; create policy admin_all_client_reviews on public.client_reviews for all to authenticated using(true) with check(true);
drop policy if exists public_read_client_reviews on public.client_reviews; create policy public_read_client_reviews on public.client_reviews for select to anon,authenticated using(active=true);
drop policy if exists admin_all_blocked_dates on public.blocked_dates; create policy admin_all_blocked_dates on public.blocked_dates for all to authenticated using(true) with check(true);
drop policy if exists public_read_blocked_dates on public.blocked_dates; create policy public_read_blocked_dates on public.blocked_dates for select to anon,authenticated using(true);


-- V5: Invoice system expense tracker
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  expid bigint generated by default as identity unique,
  expense_date date not null default current_date,
  category text not null,
  description text,
  paid_to text,
  payment_mode text not null default 'Cash',
  amount numeric(12,2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Add the visible sequential Expense ID to existing installations too.
alter table public.expenses add column if not exists event_id uuid references public.events(id) on delete set null;
alter table public.expenses add column if not exists expid bigint generated by default as identity;
create unique index if not exists expenses_expid_uidx on public.expenses(expid);
create index if not exists expenses_expense_date_idx on public.expenses(expense_date);
alter table public.expenses enable row level security;
drop policy if exists admin_all_expenses on public.expenses;
create policy admin_all_expenses on public.expenses for all to authenticated using (true) with check (true);

-- V7: Separate Studio Daily Working Billing (does not modify invoices)
create table if not exists public.studio_daily_bills (
 id uuid primary key default gen_random_uuid(),
 bill_no text not null unique,
 bill_date date not null default current_date,
 party_id uuid references public.parties(id) on delete set null,
 client_name text,
 contact_number text,
 address text,
 work_ref text,
 subtotal_amount numeric(12,2) not null default 0,
 discount_amount numeric(12,2) not null default 0,
 net_amount numeric(12,2) not null default 0,
 advance_amount numeric(12,2) not null default 0,
 balance_amount numeric(12,2) not null default 0,
 payment_mode text not null default 'Cash',
 notes text,
 created_at timestamptz not null default now()
);
create table if not exists public.studio_daily_bill_items (
 id uuid primary key default gen_random_uuid(),
 bill_id uuid not null references public.studio_daily_bills(id) on delete cascade,
 item_id uuid references public.items(id) on delete set null,
 item_name text not null,
 qty numeric(12,2) not null default 1,
 rate numeric(12,2) not null default 0,
 amount numeric(12,2) not null default 0,
 created_at timestamptz not null default now()
);
create index if not exists idx_studio_daily_bills_date on public.studio_daily_bills(bill_date desc);
create index if not exists idx_studio_daily_bill_items_bill on public.studio_daily_bill_items(bill_id);
alter table public.receipts add column if not exists bill_id uuid references public.studio_daily_bills(id) on delete set null;
create index if not exists idx_receipt_bill on public.receipts(bill_id);
alter table public.studio_daily_bills enable row level security;
alter table public.studio_daily_bill_items enable row level security;
drop policy if exists admin_all_studio_daily_bills on public.studio_daily_bills;
create policy admin_all_studio_daily_bills on public.studio_daily_bills for all to authenticated using (true) with check (true);
drop policy if exists admin_all_studio_daily_bill_items on public.studio_daily_bill_items;
create policy admin_all_studio_daily_bill_items on public.studio_daily_bill_items for all to authenticated using (true) with check (true);

-- V8: Invoice payment summary fields (existing Invoice page only)
alter table public.invoices add column if not exists discount_amount numeric(12,2) not null default 0;
alter table public.invoices add column if not exists advance_amount numeric(12,2) not null default 0;
alter table public.invoices add column if not exists remaining_amount numeric(12,2) not null default 0;
alter table public.invoices add column if not exists payment_mode text not null default 'Cash';

-- V9: Unique Item / Event / Service IDs and prevent duplicate names
alter table public.items add column if not exists item_code text;
update public.items set item_code='ITM-MIG-'||upper(substr(replace(id::text,'-',''),1,8)) where item_code is null or btrim(item_code)='';
create unique index if not exists items_item_code_uidx on public.items(item_code);
-- Keep existing records, but normalize duplicate names so a case-insensitive unique index can be applied safely.
with dup as (
  select id, item_name, row_number() over(partition by lower(btrim(item_name)) order by created_at,id) rn
  from public.items
)
update public.items i set item_name=i.item_name||' (Duplicate '||dup.rn||')'
from dup where dup.id=i.id and dup.rn>1;
create unique index if not exists items_item_name_lower_uidx on public.items(lower(btrim(item_name)));

alter table public.events add column if not exists event_code text;
update public.events set event_code='EVT-MIG-'||upper(substr(replace(id::text,'-',''),1,8)) where event_code is null or btrim(event_code)='';
create unique index if not exists events_event_code_uidx on public.events(event_code);
with dup as (
  select id, event_name, row_number() over(partition by lower(btrim(event_name)) order by created_at,id) rn
  from public.events
)
update public.events e set event_name=e.event_name||' (Duplicate '||dup.rn||')'
from dup where dup.id=e.id and dup.rn>1;
create unique index if not exists events_event_name_lower_uidx on public.events(lower(btrim(event_name)));

alter table public.photo_service_master add column if not exists service_code text;
update public.photo_service_master set service_code='SRV-MIG-'||upper(substr(replace(id::text,'-',''),1,8)) where service_code is null or btrim(service_code)='';
create unique index if not exists photo_service_master_service_code_uidx on public.photo_service_master(service_code);
with dup as (
  select id, name, row_number() over(partition by lower(btrim(name)) order by created_at,id) rn
  from public.photo_service_master
)
update public.photo_service_master s set name=s.name||' (Duplicate '||dup.rn||')'
from dup where dup.id=s.id and dup.rn>1;
create unique index if not exists photo_service_master_name_lower_uidx on public.photo_service_master(lower(btrim(name)));


-- V10: Daily Collection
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


-- Multiple event details per invoice (date, name, reporting time, location).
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
create index if not exists idx_invoice_events_invoice_order on public.invoice_events(invoice_id,sort_order,event_date);
alter table public.invoice_events enable row level security;
drop policy if exists admin_all_invoice_events on public.invoice_events;
create policy admin_all_invoice_events on public.invoice_events for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.invoice_events to authenticated;
