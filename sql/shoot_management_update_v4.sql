-- SHREE STUDIO V4: Session-specific photographer assignments
-- Run in Supabase SQL Editor after the existing Shoot Management migrations.
alter table public.sm_team
  add column if not exists session_id uuid references public.sm_sessions(id) on delete set null;
create index if not exists sm_team_session_id_idx on public.sm_team(session_id);
