-- SHREE STUDIO: allow independent photographer assignments for every invoice event date.
-- Run this migration in Supabase SQL Editor after the existing Shoot Management migrations.

alter table public.sm_team
  add column if not exists assignment_date date;

create index if not exists sm_team_session_assignment_date_idx
  on public.sm_team(session_id, assignment_date);

-- Existing rows with NULL assignment_date are legacy assignments. The UI continues
-- to display them against all dates; new assignments are stored against one date.
