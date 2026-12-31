-- SHREE STUDIO · Shoot Management: preserve invoice-linked session IDs on invoice edits
-- Run this once in Supabase SQL Editor after the existing Shoot Management schema.
create or replace function public.sm_sync_invoice_to_shoot()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
declare
  v_client text;
  v_event text;
  v_shoot_id uuid;
  v_status text;
begin
  if tg_op='DELETE' then
    update public.sm_shoots
       set status='Cancelled',
           notes=concat_ws(E'\\n',nullif(notes,''),'Invoice deleted: event booking cancelled')
     where invoice_id=old.id;
    return old;
  end if;

  select party_name into v_client from public.parties where id=new.party_id;
  select event_name into v_event from public.events where id=new.event_id;
  v_status:=case when lower(coalesce(new.status,'')) in ('cancelled','canceled','void')
                 then 'Cancelled' else 'Confirmed' end;

  insert into public.sm_shoots(
    shoot_kind,invoice_id,invoice_no,client_name,mobile,shoot_title,shoot_category,
    shoot_date,end_date,location,invoice_amount,status,notes,event_details
  )
  values(
    'event',new.id,new.invoice_no,coalesce(v_client,'Client'),
    (select contact_number from public.parties where id=new.party_id),
    coalesce(v_event,'Event'),coalesce(v_event,'Other'),
    coalesce(new.start_date,new.invoice_date),
    coalesce(new.end_date,new.start_date,new.invoice_date),
    new.location,coalesce(new.grand_total,0),v_status,new.notes,new.notes
  )
  on conflict(invoice_id) do update
    set invoice_no=excluded.invoice_no,
        client_name=excluded.client_name,
        mobile=excluded.mobile,
        shoot_title=excluded.shoot_title,
        shoot_category=excluded.shoot_category,
        shoot_date=excluded.shoot_date,
        end_date=excluded.end_date,
        location=excluded.location,
        invoice_amount=excluded.invoice_amount,
        status=case when excluded.status='Cancelled' then 'Cancelled'
                    when public.sm_shoots.status='Cancelled' then 'Confirmed'
                    else public.sm_shoots.status end,
        notes=excluded.notes,
        event_details=excluded.event_details
  returning id into v_shoot_id;

  -- Remove only obsolete, unassigned auto sessions. Assigned session rows retain their IDs.
  delete from public.sm_sessions ss
   where ss.shoot_id=v_shoot_id
     and ss.session_name like '% Session'
     and ss.session_date not between coalesce(new.start_date,new.invoice_date)
                                  and coalesce(new.end_date,new.start_date,new.invoice_date)
     and not exists (select 1 from public.sm_team tm where tm.session_id=ss.id);

  -- Unique(shoot_id, session_date, session_name) makes this repeat-safe.
  insert into public.sm_sessions(shoot_id,session_date,session_name,location,status)
  select v_shoot_id,gs.session_date::date,coalesce(v_event,'Event')||' Session',
         new.location,v_status
    from generate_series(
      coalesce(new.start_date,new.invoice_date)::timestamp,
      coalesce(new.end_date,new.start_date,new.invoice_date)::timestamp,
      interval '1 day'
    ) as gs(session_date)
  on conflict(shoot_id,session_date,session_name) do update
    set location=excluded.location,status=excluded.status;

  return new;
end;
$$;
