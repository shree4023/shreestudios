-- SHREE STUDIO: atomic multi-invoice / studio-bill receipt allocation
-- Apply this migration in Supabase SQL Editor before using the updated Receive Amount screen.
-- All inserts and balance updates run in one PostgreSQL transaction. Any error rolls back the whole batch.

create or replace function public.create_receipt_batch(p_receipts jsonb)
returns setof public.receipts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_saved public.receipts%rowtype;
  v_invoice_total numeric(12,2);
  v_invoice_advance numeric(12,2);
  v_invoice_party uuid;
  v_bill_total numeric(12,2);
  v_bill_advance numeric(12,2);
  v_bill_party uuid;
  v_paid numeric(12,2);
  v_amount numeric(12,2);
  v_party uuid;
  v_invoice_id uuid;
  v_bill_id uuid;
  v_remaining numeric(12,2);
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if jsonb_typeof(p_receipts) <> 'array' then
    raise exception 'Receipt payload must be a JSON array';
  end if;
  v_count := jsonb_array_length(p_receipts);
  if v_count < 1 or v_count > 50 then
    raise exception 'A receipt batch must contain between 1 and 50 allocations';
  end if;

  for v_item in select value from jsonb_array_elements(p_receipts)
  loop
    v_amount := round(coalesce((v_item->>'received_amount')::numeric, 0), 2);
    v_party := nullif(v_item->>'party_id','')::uuid;
    v_invoice_id := nullif(v_item->>'invoice_id','')::uuid;
    v_bill_id := nullif(v_item->>'bill_id','')::uuid;

    if coalesce(v_item->>'receipt_no','') = '' or v_party is null or v_amount <= 0 then
      raise exception 'Receipt number, client and positive amount are required';
    end if;
    if (v_invoice_id is null) = (v_bill_id is null) then
      raise exception 'Each receipt must reference exactly one invoice or studio bill';
    end if;

    if v_invoice_id is not null then
      select grand_total, coalesce(advance_amount,0), party_id
        into v_invoice_total, v_invoice_advance, v_invoice_party
        from public.invoices where id=v_invoice_id for update;
      if not found then raise exception 'Invoice not found'; end if;
      if v_invoice_party is distinct from v_party then raise exception 'Invoice client does not match selected client'; end if;
      select coalesce(sum(received_amount),0) into v_paid from public.receipts where invoice_id=v_invoice_id;
      v_remaining := greatest(0, v_invoice_total - v_invoice_advance - v_paid);
      if v_amount > v_remaining then raise exception 'Receipt exceeds invoice pending balance'; end if;
    else
      select net_amount, coalesce(advance_amount,0), party_id
        into v_bill_total, v_bill_advance, v_bill_party
        from public.studio_daily_bills where id=v_bill_id for update;
      if not found then raise exception 'Studio Bill not found'; end if;
      if v_bill_party is not null and v_bill_party is distinct from v_party then
        raise exception 'Studio Bill client does not match selected client';
      end if;
      select coalesce(sum(received_amount),0) into v_paid from public.receipts where bill_id=v_bill_id;
      v_remaining := greatest(0, v_bill_total - v_bill_advance - v_paid);
      if v_amount > v_remaining then raise exception 'Receipt exceeds Studio Bill pending balance'; end if;
    end if;

    insert into public.receipts(
      receipt_no, receipt_date, party_id, invoice_id, bill_id,
      received_amount, payment_mode, notes
    ) values (
      v_item->>'receipt_no',
      coalesce(nullif(v_item->>'receipt_date','')::date, current_date),
      v_party, v_invoice_id, v_bill_id,
      v_amount,
      coalesce(nullif(v_item->>'payment_mode',''),'Cash'),
      nullif(v_item->>'notes','')
    ) returning * into v_saved;

    if v_invoice_id is not null then
      select coalesce(sum(received_amount),0) into v_paid from public.receipts where invoice_id=v_invoice_id;
      v_remaining := greatest(0, v_invoice_total - v_invoice_advance - v_paid);
      update public.invoices
        set remaining_amount=v_remaining,
            status=case when v_remaining<=0 and v_invoice_total>0 then 'Paid'
                        when v_paid+v_invoice_advance>0 then 'Partial' else 'Pending' end
        where id=v_invoice_id;
    else
      select coalesce(sum(received_amount),0) into v_paid from public.receipts where bill_id=v_bill_id;
      v_remaining := greatest(0, v_bill_total - v_bill_advance - v_paid);
      update public.studio_daily_bills set balance_amount=v_remaining where id=v_bill_id;
    end if;

    return next v_saved;
  end loop;
  return;
end;
$$;

revoke all on function public.create_receipt_batch(jsonb) from public;
grant execute on function public.create_receipt_batch(jsonb) to authenticated;
