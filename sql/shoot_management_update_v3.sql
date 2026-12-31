-- SHREE STUDIO Shoot Management V3
-- Run once in Supabase SQL Editor after the existing Shoot Management schema.

-- Studio Shoot can retain the Client Master relation (existing manual shoots remain valid).
alter table public.sm_shoots add column if not exists party_id uuid references public.parties(id) on delete set null;
create index if not exists sm_shoots_party_id_idx on public.sm_shoots(party_id);

-- Convert freelancer IDs to FL001, FL002, ... and continue the sequence for new profiles.
create sequence if not exists public.sm_freelancer_code_seq;
with numbered as (
  select id, row_number() over (order by created_at nulls first, id) as rn
  from public.sm_freelancers
)
update public.sm_freelancers f
set freelancer_code = 'FL' || lpad(numbered.rn::text, 3, '0')
from numbered
where numbered.id = f.id;
select setval('public.sm_freelancer_code_seq', greatest((select count(*) from public.sm_freelancers), 1), (select count(*) from public.sm_freelancers) > 0);

alter table public.sm_freelancers alter column freelancer_code set default null;

create or replace function public.sm_generate_freelancer_code()
returns trigger language plpgsql as $$
begin
  if new.freelancer_code is null or new.freelancer_code !~ '^FL[0-9]+$' then
    new.freelancer_code := 'FL' || lpad(nextval('public.sm_freelancer_code_seq')::text, 3, '0');
  end if;
  return new;
end;
$$;
drop trigger if exists sm_freelancer_code_generate on public.sm_freelancers;
create trigger sm_freelancer_code_generate
before insert on public.sm_freelancers
for each row execute function public.sm_generate_freelancer_code();
