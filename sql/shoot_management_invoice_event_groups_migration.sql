-- SHREE STUDIO: group invoice event dates into one Event Session per program.
-- Run after invoice_events and Shoot Management tables exist.
-- One grouped session owns the photographer assignment for all dates in that program.

begin;

alter table public.sm_sessions add column if not exists event_group_key text;
alter table public.sm_sessions add column if not exists event_dates date[] not null default '{}';
alter table public.sm_sessions add column if not exists reporting_time time without time zone;
-- The former uniqueness rule prevented two same-name programs at one date
-- from being split by location/reporting time. event_group_key is the new identity.
alter table public.sm_sessions drop constraint if exists sm_sessions_shoot_id_session_date_session_name_key;
create unique index if not exists sm_sessions_event_group_unique
  on public.sm_sessions(shoot_id,event_group_key) where event_group_key is not null;

create or replace function public.sm_sync_invoice_to_shoot() returns trigger
language plpgsql security definer set search_path=public as $$
declare
  v_client text;
  v_event text;
  v_shoot_id uuid;
  v_status text;
  v_start date;
  v_end date;
  v_location text;
  g record;
  v_key text;
  v_session_id uuid;
  v_old record;
begin
  if tg_op='DELETE' then
    delete from public.sm_shoots where invoice_id=old.id;
    return old;
  end if;

  select party_name into v_client from public.parties where id=new.party_id;
  select min(event_date),max(event_date) into v_start,v_end
    from public.invoice_events where invoice_id=new.id;
  select event_name,location into v_event,v_location
    from public.invoice_events where invoice_id=new.id order by sort_order,event_date limit 1;
  v_start:=coalesce(v_start,new.start_date,new.invoice_date);
  v_end:=coalesce(v_end,new.end_date,v_start);
  v_event:=coalesce(v_event,(select event_name from public.events where id=new.event_id),'Event');
  v_location:=coalesce(v_location,new.location);
  v_status:=case when lower(coalesce(new.status,'')) in ('cancelled','canceled','void') then 'Cancelled' else 'Confirmed' end;

  insert into public.sm_shoots(shoot_kind,invoice_id,invoice_no,client_name,mobile,shoot_title,shoot_category,shoot_date,end_date,location,invoice_amount,status,notes,event_details)
  values('event',new.id,new.invoice_no,coalesce(v_client,'Client'),(select contact_number from public.parties where id=new.party_id),coalesce(v_event,'Event'),coalesce(v_event,'Other'),v_start,v_end,v_location,coalesce(new.grand_total,0),v_status,new.notes,new.notes)
  on conflict(invoice_id) do update set invoice_no=excluded.invoice_no,client_name=excluded.client_name,mobile=excluded.mobile,shoot_title=excluded.shoot_title,shoot_category=excluded.shoot_category,shoot_date=excluded.shoot_date,end_date=excluded.end_date,location=excluded.location,invoice_amount=excluded.invoice_amount,status=case when excluded.status='Cancelled' then 'Cancelled' when public.sm_shoots.status='Cancelled' then 'Confirmed' else public.sm_shoots.status end,notes=excluded.notes,event_details=excluded.event_details
  returning id into v_shoot_id;

  -- Build one session for each distinct program + location + reporting-time combination.
  for g in
    select event_name,coalesce(location,'') as location,reporting_time,
           array_agg(distinct event_date order by event_date) as dates,
           min(event_date) as first_date
    from public.invoice_events
    where invoice_id=new.id and nullif(trim(event_name),'') is not null
    group by event_name,coalesce(location,''),reporting_time
    order by min(event_date),event_name
  loop
    v_key:=md5(lower(trim(g.event_name))||'|'||lower(trim(g.location))||'|'||coalesce(g.reporting_time::text,''));
    v_session_id:=null;

    select id into v_session_id from public.sm_sessions
      where shoot_id=v_shoot_id and event_group_key=v_key limit 1;

    -- Adopt the earliest pre-migration date session for this program where possible.
    if v_session_id is null then
      select id into v_session_id from public.sm_sessions
       where shoot_id=v_shoot_id and event_group_key is null
         and lower(trim(coalesce(session_name,'')))=lower(trim(g.event_name||' Session'))
         and session_date=any(g.dates)
       order by session_date,id limit 1;
    end if;

    if v_session_id is null then
      insert into public.sm_sessions(shoot_id,session_date,session_name,location,status,event_group_key,event_dates,reporting_time)
      values(v_shoot_id,g.first_date,g.event_name||' Session',nullif(g.location,''),v_status,v_key,g.dates,g.reporting_time)
      returning id into v_session_id;
    else
      update public.sm_sessions set session_date=g.first_date,session_name=g.event_name||' Session',
        location=nullif(g.location,''),status=v_status,event_group_key=v_key,event_dates=g.dates,
        reporting_time=g.reporting_time
      where id=v_session_id;
    end if;

    -- Consolidate legacy one-row-per-day sessions into the single group while
    -- retaining their photographer/payment rows and payment ledger references.
    for v_old in
      select id from public.sm_sessions
      where shoot_id=v_shoot_id and id<>v_session_id and event_group_key is null
        and lower(trim(coalesce(session_name,'')))=lower(trim(g.event_name||' Session'))
        and session_date=any(g.dates)
    loop
      update public.sm_team set session_id=v_session_id where session_id=v_old.id;
      delete from public.sm_sessions where id=v_old.id;
    end loop;

    -- Merge duplicate photographer rows created by legacy per-day sessions.
    -- Repoint payment transactions to the retained team row before deleting duplicates.
    for v_old in
      select distinct on (dup.id) dup.id as duplicate_id, keep.id as keep_id
      from public.sm_team dup
      join public.sm_team keep on keep.session_id=dup.session_id
       and keep.id<>dup.id
       and coalesce(keep.freelancer_id::text,lower(trim(keep.person_name)))=
           coalesce(dup.freelancer_id::text,lower(trim(dup.person_name)))
       and keep.id::text < dup.id::text
      where dup.session_id=v_session_id
      order by dup.id,keep.id
    loop
      update public.sm_payments set team_id=v_old.keep_id where team_id=v_old.duplicate_id;
      delete from public.sm_team where id=v_old.duplicate_id;
    end loop;

    -- Recalculate daily assignments for the full grouped date count.
    update public.sm_team set work_days=cardinality(g.dates),
      total_payment=round(daily_rate*cardinality(g.dates),2)
    where session_id=v_session_id and assignment_date is null
      and lower(coalesce(payment_type,''))='daily' and daily_rate>0;
  end loop;

  -- Remove only stale, unassigned generated groups; never discard a crew/payment link.
  delete from public.sm_sessions ss
   where ss.shoot_id=v_shoot_id and ss.event_group_key is not null
     and not exists (
       select 1 from public.invoice_events ie where ie.invoice_id=new.id
        and md5(lower(trim(ie.event_name))||'|'||lower(trim(coalesce(ie.location,'')))||'|'||coalesce(ie.reporting_time::text,''))=ss.event_group_key
     )
     and not exists (select 1 from public.sm_team tm where tm.session_id=ss.id);

  return new;
end;
$$;

drop trigger if exists sm_invoice_sync on public.invoices;
create trigger sm_invoice_sync after insert or update or delete on public.invoices
for each row execute function public.sm_sync_invoice_to_shoot();

-- The invoice RPC inserts invoice_events after the invoice row. Re-sync the linked
-- shoot after event rows change so the complete multi-event date list is available.
create or replace function public.sm_resync_shoot_after_invoice_event_change() returns trigger
language plpgsql security definer set search_path=public as $$
declare v_invoice_id uuid;
begin
  v_invoice_id:=case when tg_op='DELETE' then old.invoice_id else new.invoice_id end;
  update public.invoices set invoice_no=invoice_no where id=v_invoice_id;
  if tg_op='DELETE' then return old; else return new; end if;
end;
$$;
drop trigger if exists sm_invoice_events_sync on public.invoice_events;
create trigger sm_invoice_events_sync after insert or update or delete on public.invoice_events
for each row execute function public.sm_resync_shoot_after_invoice_event_change();

-- Re-run invoice sync for existing invoices so multi-day dates are consolidated.
update public.invoices set invoice_no=invoice_no;

commit;
