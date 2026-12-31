-- SHREE STUDIO · Shoot Management module schema
-- Run once in Supabase SQL Editor. Existing dashboard tables are not modified except invoice trigger integration.
create extension if not exists pgcrypto;

create sequence if not exists public.sm_freelancer_code_seq start 1;
create table if not exists public.sm_freelancers (
 id uuid primary key default gen_random_uuid(), freelancer_code text not null unique default ('FL' || lpad(nextval('public.sm_freelancer_code_seq')::text,3,'0')), full_name text not null, mobile text not null, second_mobile text,
 address text, note text, profile_photo_url text, skills text[] not null default '{}', camera_details text,
 recruitment_type text not null default 'Freelancer', payment_preference text not null default 'Per Shoot',
 default_rate numeric(12,2) not null default 0, joining_date date, active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint sm_freelancers_mobile_unique unique(mobile)
);
-- Backward-compatible freelancer profile fields for existing installations.
alter table public.sm_freelancers add column if not exists freelancer_code text;
alter table public.sm_freelancers add column if not exists second_mobile text;
alter table public.sm_freelancers add column if not exists note text;
with numbered as (select id,row_number() over(order by created_at nulls first,id) rn from public.sm_freelancers) update public.sm_freelancers f set freelancer_code='FL'||lpad(numbered.rn::text,3,'0') from numbered where numbered.id=f.id;
select setval('public.sm_freelancer_code_seq',greatest((select count(*) from public.sm_freelancers),1),(select count(*) from public.sm_freelancers)>0);
create or replace function public.sm_generate_freelancer_code() returns trigger language plpgsql as $$ begin if new.freelancer_code is null or new.freelancer_code !~ '^FL[0-9]+$' then new.freelancer_code:='FL'||lpad(nextval('public.sm_freelancer_code_seq')::text,3,'0'); end if; return new; end; $$;
drop trigger if exists sm_freelancer_code_generate on public.sm_freelancers; create trigger sm_freelancer_code_generate before insert on public.sm_freelancers for each row execute function public.sm_generate_freelancer_code();
alter table public.sm_freelancers alter column freelancer_code set default ('FL' || lpad(nextval('public.sm_freelancer_code_seq')::text,3,'0'));
alter table public.sm_freelancers alter column freelancer_code set not null;
create unique index if not exists sm_freelancers_code_unique on public.sm_freelancers(freelancer_code);

create table if not exists public.sm_shoots (
 id uuid primary key default gen_random_uuid(), shoot_kind text not null check(shoot_kind in ('studio','freelancer','event')),
 party_id uuid references public.parties(id) on delete set null, invoice_id uuid unique references public.invoices(id) on delete cascade, invoice_no text,
 client_name text, mobile text, shoot_title text, shoot_category text, shoot_date date not null,
 end_date date, event_time text, start_time time, end_time time, location text,
 photographer_name text, assistant_name text, freelancer_id uuid references public.sm_freelancers(id) on delete set null,
 freelancer_name text, assigned_work text, payment_type text, total_payment numeric(12,2) not null default 0,
 advance_payment numeric(12,2) not null default 0, invoice_amount numeric(12,2) not null default 0,
 status text not null default 'Planned', notes text, event_details text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.sm_shoots add column if not exists party_id uuid references public.parties(id) on delete set null;
create index if not exists sm_shoots_party_id_idx on public.sm_shoots(party_id);
create index if not exists sm_shoots_date_idx on public.sm_shoots(shoot_date);
create index if not exists sm_shoots_kind_idx on public.sm_shoots(shoot_kind);
create table if not exists public.sm_sessions (
 id uuid primary key default gen_random_uuid(), shoot_id uuid not null references public.sm_shoots(id) on delete cascade,
 session_date date not null, start_time time, end_time time, location text, session_name text, status text not null default 'Planned',
 created_at timestamptz not null default now(), unique(shoot_id,session_date,session_name)
);
create table if not exists public.sm_team (
 id uuid primary key default gen_random_uuid(), shoot_id uuid not null references public.sm_shoots(id) on delete cascade,
 freelancer_id uuid references public.sm_freelancers(id) on delete set null, person_name text not null, mobile text,
 recruitment_type text, designation text, skills text[] not null default '{}', camera_brand text, camera_model text,
 camera_serial text, lens_details text, equipment_details text, equipment_owner text, equipment_issued boolean not null default false,
 equipment_returned boolean not null default false, payment_type text, total_payment numeric(12,2) not null default 0,
 notes text, created_at timestamptz not null default now()
);
-- Daily-rate based freelancer assignment accounting.
alter table public.sm_team add column if not exists daily_rate numeric(12,2) not null default 0;
alter table public.sm_team add column if not exists work_days numeric(8,2) not null default 1;

alter table public.sm_team add column if not exists session_id uuid references public.sm_sessions(id) on delete set null;
alter table public.sm_team add column if not exists assignment_date date;
create index if not exists sm_team_session_assignment_date_idx on public.sm_team(session_id,assignment_date);
create index if not exists sm_team_session_id_idx on public.sm_team(session_id);

create table if not exists public.sm_payments (
 id uuid primary key default gen_random_uuid(), team_id uuid references public.sm_team(id) on delete set null,
 freelancer_id uuid references public.sm_freelancers(id) on delete set null, freelancer_name text,
 reference text, amount numeric(12,2) not null check(amount>0), payment_date date not null default current_date,
 payment_method text not null default 'UPI', transaction_reference text, notes text,
 created_at timestamptz not null default now()
);

-- Keep updated timestamps current on editable master/booking rows.
create or replace function public.sm_set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at=now(); return new; end; $$;
drop trigger if exists sm_freelancers_updated on public.sm_freelancers;
create trigger sm_freelancers_updated before update on public.sm_freelancers for each row execute function public.sm_set_updated_at();
drop trigger if exists sm_shoots_updated on public.sm_shoots;
create trigger sm_shoots_updated before update on public.sm_shoots for each row execute function public.sm_set_updated_at();

-- Invoice create/update automatically creates or updates one linked Event Shoot and its date sessions.
create or replace function public.sm_sync_invoice_to_shoot() returns trigger language plpgsql security definer set search_path=public as $$
declare v_client text; v_event text; v_shoot_id uuid; v_status text;
begin
 if tg_op='DELETE' then
   -- Removing an invoice also removes its automatically generated Event Shoot.
   -- sm_sessions and sm_team cascade from sm_shoots; payment ledger rows are retained.
   delete from public.sm_shoots where invoice_id=old.id;
   return old;
 end if;
 select party_name into v_client from public.parties where id=new.party_id;
 select event_name into v_event from public.events where id=new.event_id;
 v_status:=case when lower(coalesce(new.status,'')) in ('cancelled','canceled','void') then 'Cancelled' else 'Confirmed' end;
 insert into public.sm_shoots(shoot_kind,invoice_id,invoice_no,client_name,mobile,shoot_title,shoot_category,shoot_date,end_date,location,invoice_amount,status,notes,event_details)
 values('event',new.id,new.invoice_no,coalesce(v_client,'Client'),(select contact_number from public.parties where id=new.party_id),coalesce(v_event,'Event'),coalesce(v_event,'Other'),coalesce(new.start_date,new.invoice_date),coalesce(new.end_date,new.start_date,new.invoice_date),new.location,coalesce(new.grand_total,0),v_status,new.notes,new.notes)
 on conflict(invoice_id) do update set invoice_no=excluded.invoice_no,client_name=excluded.client_name,mobile=excluded.mobile,shoot_title=excluded.shoot_title,shoot_category=excluded.shoot_category,shoot_date=excluded.shoot_date,end_date=excluded.end_date,location=excluded.location,invoice_amount=excluded.invoice_amount,status=case when excluded.status='Cancelled' then 'Cancelled' when public.sm_shoots.status='Cancelled' then 'Confirmed' else public.sm_shoots.status end,notes=excluded.notes,event_details=excluded.event_details
 returning id into v_shoot_id;
 -- Keep existing session IDs so freelancer assignments remain linked when an invoice is edited.
 delete from public.sm_sessions ss
 where ss.shoot_id=v_shoot_id
   and ss.session_name like '% Session'
   and ss.session_date not between coalesce(new.start_date,new.invoice_date)
                              and coalesce(new.end_date,new.start_date,new.invoice_date)
   and not exists (select 1 from public.sm_team tm where tm.session_id=ss.id);
 insert into public.sm_sessions(shoot_id,session_date,session_name,location,status)
 select v_shoot_id,gs.session_date::date,coalesce(v_event,'Event')||' Session',new.location,v_status
 from generate_series(coalesce(new.start_date,new.invoice_date)::timestamp,coalesce(new.end_date,new.start_date,new.invoice_date)::timestamp,interval '1 day') as gs(session_date)
 on conflict(shoot_id,session_date,session_name) do update set location=excluded.location,status=excluded.status;
 return new;
end; $$;
drop trigger if exists sm_invoice_sync on public.invoices;
create trigger sm_invoice_sync after insert or update or delete on public.invoices for each row execute function public.sm_sync_invoice_to_shoot();

-- Backfill existing invoices once; the unique invoice_id constraint makes this safe to rerun.
insert into public.sm_shoots(shoot_kind,invoice_id,invoice_no,client_name,mobile,shoot_title,shoot_category,shoot_date,end_date,location,invoice_amount,status,notes,event_details)
select 'event',i.id,i.invoice_no,coalesce(p.party_name,'Client'),p.contact_number,coalesce(e.event_name,'Event'),coalesce(e.event_name,'Other'),coalesce(i.start_date,i.invoice_date),coalesce(i.end_date,i.start_date,i.invoice_date),i.location,coalesce(i.grand_total,0),case when lower(coalesce(i.status,'')) in ('cancelled','canceled','void') then 'Cancelled' else 'Confirmed' end,i.notes,i.notes
from public.invoices i left join public.parties p on p.id=i.party_id left join public.events e on e.id=i.event_id
on conflict(invoice_id) do nothing;
insert into public.sm_sessions(shoot_id,session_date,session_name,location,status)
select s.id,gs.session_date::date,coalesce(s.shoot_title,'Event')||' Session',s.location,s.status
from public.sm_shoots s cross join lateral generate_series(s.shoot_date::timestamp,coalesce(s.end_date,s.shoot_date)::timestamp,interval '1 day') as gs(session_date)
where s.shoot_kind='event' on conflict(shoot_id,session_date,session_name) do nothing;

-- Authenticated admin workspace access. Restrict these tables to signed-in users; do not expose anon access.
do $$ declare t text; begin
 foreach t in array array['sm_freelancers','sm_shoots','sm_sessions','sm_team','sm_payments'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('drop policy if exists %I on public.%I',t||'_authenticated_all',t);
  execute format('create policy %I on public.%I for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null)',t||'_authenticated_all',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 end loop;
end $$;
grant execute on function public.sm_sync_invoice_to_shoot() to authenticated;
