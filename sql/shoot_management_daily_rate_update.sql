-- SHREE STUDIO: daily-rate payment support for Shoot Management
-- Run this once in Supabase SQL Editor before using the updated ZIP.

alter table public.sm_team
  add column if not exists daily_rate numeric(12,2) not null default 0;

alter table public.sm_team
  add column if not exists work_days numeric(8,2) not null default 1;
