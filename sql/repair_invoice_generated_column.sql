-- SHREE STUDIO - Invoice generated-column repair
-- Run this once in Supabase SQL Editor for existing deployments.
-- invoice_items.total_amount is GENERATED ALWAYS AS (qty * rate).
-- The old function attempted to insert total_amount explicitly, which PostgreSQL rejects.

create or replace function public.save_invoice_with_items(
  p_invoice_id uuid,
  p_invoice jsonb,
  p_items jsonb
) returns public.invoices
language plpgsql
security definer
set search_path=public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_invoice_id is null then
    insert into public.invoices(
      invoice_no,invoice_date,party_id,event_id,start_date,end_date,location,
      subtotal,discount_amount,advance_amount,remaining_amount,payment_mode,
      grand_total,bank_id,qr_id,notes,status
    ) values (
      p_invoice->>'invoice_no',(p_invoice->>'invoice_date')::date,(p_invoice->>'party_id')::uuid,
      nullif(p_invoice->>'event_id','')::uuid,nullif(p_invoice->>'start_date','')::date,
      nullif(p_invoice->>'end_date','')::date,p_invoice->>'location',
      coalesce((p_invoice->>'subtotal')::numeric,0),
      coalesce((p_invoice->>'discount_amount')::numeric,0),
      coalesce((p_invoice->>'advance_amount')::numeric,0),
      coalesce((p_invoice->>'remaining_amount')::numeric,0),
      coalesce(p_invoice->>'payment_mode','Cash'),
      coalesce((p_invoice->>'grand_total')::numeric,0),
      nullif(p_invoice->>'bank_id','')::uuid,nullif(p_invoice->>'qr_id','')::uuid,
      p_invoice->>'notes',p_invoice->>'status'
    ) returning id into v_id;
  else
    update public.invoices set
      invoice_no=p_invoice->>'invoice_no',
      invoice_date=(p_invoice->>'invoice_date')::date,
      party_id=(p_invoice->>'party_id')::uuid,
      event_id=nullif(p_invoice->>'event_id','')::uuid,
      start_date=nullif(p_invoice->>'start_date','')::date,
      end_date=nullif(p_invoice->>'end_date','')::date,
      location=p_invoice->>'location',
      subtotal=coalesce((p_invoice->>'subtotal')::numeric,0),
      discount_amount=coalesce((p_invoice->>'discount_amount')::numeric,0),
      advance_amount=coalesce((p_invoice->>'advance_amount')::numeric,0),
      remaining_amount=coalesce((p_invoice->>'remaining_amount')::numeric,0),
      payment_mode=coalesce(p_invoice->>'payment_mode','Cash'),
      grand_total=coalesce((p_invoice->>'grand_total')::numeric,0),
      bank_id=nullif(p_invoice->>'bank_id','')::uuid,
      qr_id=nullif(p_invoice->>'qr_id','')::uuid,
      notes=p_invoice->>'notes',
      status=p_invoice->>'status'
    where id=p_invoice_id returning id into v_id;

    if v_id is null then
      raise exception 'Invoice record not found';
    end if;

    delete from public.invoice_items where invoice_id=v_id;
  end if;

  insert into public.invoice_items(
    invoice_id,item_id,item_name,description,qty,rate
  )
  select
    v_id,
    nullif(x->>'item_id','')::uuid,
    x->>'item_name',
    x->>'description',
    coalesce((x->>'qty')::numeric,0),
    coalesce((x->>'rate')::numeric,0)
  from jsonb_array_elements(coalesce(p_items,'[]'::jsonb)) x;

  return (select i from public.invoices i where i.id=v_id);
end;
$$;

grant execute on function public.save_invoice_with_items(uuid,jsonb,jsonb) to authenticated;
