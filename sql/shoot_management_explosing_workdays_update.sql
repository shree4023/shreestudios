-- SHREE STUDIO: Explosing multi-day schedule + Lead Photographer payment integration
-- Run after shoot_management_schema.sql in Supabase SQL Editor.
create table if not exists public.sm_working_days (
  id uuid primary key default gen_random_uuid(),
  shoot_id uuid not null references public.sm_shoots(id) on delete cascade,
  work_date date not null,
  reporting_time time,
  end_time time,
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sm_working_days_unique unique (shoot_id, work_date, reporting_time, end_time, location)
);
create index if not exists sm_working_days_shoot_id_idx on public.sm_working_days(shoot_id);
create index if not exists sm_working_days_date_idx on public.sm_working_days(work_date);
-- The existing sm_freelancers table is reused as the Lead Photographer Master.
-- Explosing shoots select a profile from it; the selected person is also written
-- into sm_team with designation='Lead Photographer' so existing Payment Summary
-- and sm_payments ledger workflows include the assigned amount.
alter table public.sm_shoots add column if not exists freelancer_id uuid references public.sm_freelancers(id) on delete set null;
alter table public.sm_working_days enable row level security;
drop policy if exists sm_working_days_authenticated_all on public.sm_working_days;
create policy sm_working_days_authenticated_all on public.sm_working_days
  for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
grant select, insert, update, delete on public.sm_working_days to authenticated;

-- Dedicated Lead Photographer Master (kept separate from general freelancer profiles).
create sequence if not exists public.sm_lead_photographer_code_seq start 1;
create table if not exists public.sm_lead_photographers (
  id uuid primary key default gen_random_uuid(),
  freelancer_code text not null unique default ('LP' || lpad(nextval('public.sm_lead_photographer_code_seq')::text,3,'0')),
  full_name text not null,
  mobile text not null unique,
  second_mobile text,
  address text,
  note text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.sm_team add column if not exists lead_photographer_id uuid references public.sm_lead_photographers(id) on delete set null;
create index if not exists sm_team_lead_photographer_idx on public.sm_team(lead_photographer_id);
alter table public.sm_lead_photographers enable row level security;
drop policy if exists sm_lead_photographers_authenticated_all on public.sm_lead_photographers;
create policy sm_lead_photographers_authenticated_all on public.sm_lead_photographers
  for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
grant select, insert, update, delete on public.sm_lead_photographers to authenticated;
grant usage, select on sequence public.sm_lead_photographer_code_seq to authenticated;
