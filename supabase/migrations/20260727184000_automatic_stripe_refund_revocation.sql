-- Keep refund state and digital entitlements consistent regardless of whether
-- the refund starts in Templify admin or directly in the Stripe Dashboard.

create or replace function public.apply_stripe_refund(
  p_payment_intent_id text,
  p_refund_id text,
  p_refund_amount integer,
  p_refund_reason text,
  p_refunded_at timestamptz,
  p_fully_refunded boolean,
  p_event_id text,
  p_event_type text
)
returns table(
  order_id uuid,
  user_id uuid,
  revoked_item_count integer,
  revoked_instance_paths text[]
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_order_id uuid;
  v_user_id uuid;
  v_checkout_session_id text;
  v_revoked_item_count integer := 0;
  v_revoked_instance_paths text[] := '{}'::text[];
begin
  if nullif(btrim(p_payment_intent_id), '') is null then
    raise exception 'Missing Stripe PaymentIntent id';
  end if;

  if nullif(btrim(p_refund_id), '') is null then
    raise exception 'Missing Stripe refund id';
  end if;

  select existing.id, existing.user_id, existing.stripe_checkout_session_id
  into v_order_id, v_user_id, v_checkout_session_id
  from public.orders as existing
  where existing.stripe_payment_intent_id = p_payment_intent_id
  for update;

  if v_order_id is null then
    return;
  end if;

  update public.orders as target
  set
    status = case
      when p_fully_refunded then 'refunded'::public.order_status
      else target.status
    end,
    refunded_at = coalesce(target.refunded_at, p_refunded_at, now()),
    refund_amount = greatest(
      coalesce(target.refund_amount, 0),
      greatest(coalesce(p_refund_amount, 0), 0)
    ),
    refund_reason = coalesce(
      nullif(btrim(p_refund_reason), ''),
      target.refund_reason
    ),
    stripe_refund_id = p_refund_id
  where target.id = v_order_id;

  if p_fully_refunded then
    with purchased_products as (
      select distinct purchased.product_id
      from public.order_items as purchased
      where purchased.order_id = v_order_id
    ),
    revocable_products as (
      select purchased.product_id
      from purchased_products as purchased
      where not exists (
        select 1
        from public.order_items as alternative_item
        join public.orders as alternative_order
          on alternative_order.id = alternative_item.order_id
        where alternative_order.user_id = v_user_id
          and alternative_order.id <> v_order_id
          and alternative_order.status in ('paid', 'fulfilled')
          and alternative_item.product_id = purchased.product_id
      )
    ),
    revoked as (
      delete from public.library_items as access
      using revocable_products as product
      where access.user_id = v_user_id
        and access.product_id = product.product_id
      returning access.instance_path
    )
    select
      count(*)::integer,
      coalesce(
        array_agg(revoked.instance_path)
          filter (where revoked.instance_path is not null),
        '{}'::text[]
      )
    into v_revoked_item_count, v_revoked_instance_paths
    from revoked;
  end if;

  if nullif(btrim(p_event_id), '') is not null then
    insert into public.stripe_webhook_events(
      id,
      event_type,
      checkout_session_id
    )
    values (
      p_event_id,
      coalesce(nullif(btrim(p_event_type), ''), 'refund.created'),
      v_checkout_session_id
    )
    on conflict (id) do nothing;
  end if;

  return query
  select
    v_order_id,
    v_user_id,
    v_revoked_item_count,
    v_revoked_instance_paths;
end;
$$;

revoke all on function public.apply_stripe_refund(
  text, text, integer, text, timestamptz, boolean, text, text
) from public, anon, authenticated;

grant execute on function public.apply_stripe_refund(
  text, text, integer, text, timestamptz, boolean, text, text
) to service_role;

-- A delayed or manually re-sent checkout webhook must never turn a refunded
-- order back into a fulfilled order.
do $migration$
declare
  function_signature constant regprocedure :=
    'public.fulfill_stripe_checkout_order(uuid,text,text,integer,integer,text,text,text,text,integer,uuid,integer,text,text,text,text,text,text,text,timestamptz,text,jsonb,text,text)'::regprocedure;
  previous_definition text;
  fixed_definition text;
begin
  select pg_get_functiondef(function_signature)
  into previous_definition;

  fixed_definition := replace(
    previous_definition,
    'status = ''fulfilled'',',
    'status = case when status = ''refunded'' then status else ''fulfilled'' end,'
  );

  if fixed_definition = previous_definition then
    raise exception
      'Expected fulfillment status assignment was not found';
  end if;

  execute fixed_definition;
end;
$migration$;

create or replace function public.prevent_refunded_library_access()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.order_id is not null and exists (
    select 1
    from public.orders as linked_order
    where linked_order.id = new.order_id
      and linked_order.status = 'refunded'
  ) then
    raise exception 'Cannot grant library access from a refunded order';
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_refunded_library_access()
from public, anon, authenticated;

drop trigger if exists prevent_refunded_library_access
on public.library_items;

create trigger prevent_refunded_library_access
before insert or update of order_id
on public.library_items
for each row
execute function public.prevent_refunded_library_access();
