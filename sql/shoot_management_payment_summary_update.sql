-- SHREE STUDIO: Explosing Lead Photographer relation + editable payment ledger
-- Run this after shoot_management_explosing_workdays_update.sql.

alter table public.sm_shoots
  add column if not exists lead_photographer_id uuid
  references public.sm_lead_photographers(id) on delete set null;
create index if not exists sm_shoots_lead_photographer_idx
  on public.sm_shoots(lead_photographer_id);

alter table public.sm_payments
  add column if not exists lead_photographer_id uuid
  references public.sm_lead_photographers(id) on delete set null;
create index if not exists sm_payments_lead_photographer_idx
  on public.sm_payments(lead_photographer_id);

-- Ensure team assignments can reference the dedicated Lead Photographer Master.
alter table public.sm_team
  add column if not exists lead_photographer_id uuid
  references public.sm_lead_photographers(id) on delete set null;
create index if not exists sm_team_lead_photographer_idx
  on public.sm_team(lead_photographer_id);

-- Keep existing RLS policies; authenticated users already have CRUD access
-- through the base Shoot Management schema policies.

-- Track the advance entered on an Explosing Shoot against its Lead Photographer assignment.
alter table public.sm_team add column if not exists advance_payment numeric(12,2) not null default 0;
