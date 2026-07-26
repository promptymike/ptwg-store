-- Production checkout hardening:
-- 1. keep the buyer's explicit digital-delivery consent with the order,
-- 2. fulfill orders, line items and library access in one database transaction,
-- 3. make the customer bug reporter available to every authenticated user,
-- 4. configure the seller identity required before checkout can start.

alter table public.orders
  add column if not exists digital_delivery_consent_at timestamptz,
  add column if not exists terms_version text;

alter table public.gift_codes
  add column if not exists digital_delivery_consent_at timestamptz,
  add column if not exists terms_version text;

alter table public.tester_feedback
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists admin_note text;

create index if not exists tester_feedback_status_created_at_idx
  on public.tester_feedback(status, created_at desc);

drop policy if exists "tester_feedback_insert_own" on public.tester_feedback;
create policy "tester_feedback_insert_own"
on public.tester_feedback
for insert
to authenticated
with check ((select auth.uid()) = user_id);

-- This function is the transaction boundary for paid Stripe Checkout Sessions.
-- It is intentionally callable only with the service role used by the verified
-- webhook and server-side success page. A retry repairs any rows that were
-- missing before this migration and never creates a second order.
create or replace function public.fulfill_stripe_checkout_order(
  p_user_id uuid,
  p_email text,
  p_currency text,
  p_subtotal integer,
  p_total integer,
  p_stripe_checkout_session_id text,
  p_stripe_payment_intent_id text,
  p_stripe_customer_id text,
  p_coupon_code text,
  p_coupon_discount_amount integer,
  p_order_bump_product_id uuid,
  p_order_bump_discount_amount integer,
  p_utm_source text,
  p_utm_medium text,
  p_utm_campaign text,
  p_utm_content text,
  p_utm_term text,
  p_referrer text,
  p_landing_page text,
  p_digital_delivery_consent_at timestamptz,
  p_terms_version text,
  p_items jsonb,
  p_event_id text,
  p_event_type text
)
returns table(order_id uuid, was_created boolean)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_order_id uuid;
  v_was_created boolean := false;
  v_existing_user_id uuid;
  v_existing_total integer;
  v_existing_payment_intent_id text;
begin
  if p_user_id is null then
    raise exception 'Missing checkout user id';
  end if;

  if nullif(btrim(p_email), '') is null then
    raise exception 'Missing checkout email';
  end if;

  if nullif(btrim(p_stripe_checkout_session_id), '') is null then
    raise exception 'Missing Stripe Checkout Session id';
  end if;

  if p_subtotal < 0 or p_total < 0 then
    raise exception 'Checkout totals cannot be negative';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Checkout must contain at least one item';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as item(
      product_id uuid,
      product_name text,
      quantity integer,
      unit_price integer
    )
    where item.product_id is null
      or nullif(btrim(item.product_name), '') is null
      or item.quantity <= 0
      or item.unit_price < 0
  ) then
    raise exception 'Checkout contains an invalid item';
  end if;

  if (
    select count(*)
    from jsonb_to_recordset(p_items) as item(product_id uuid)
  ) <> (
    select count(distinct item.product_id)
    from jsonb_to_recordset(p_items) as item(product_id uuid)
  ) then
    raise exception 'Checkout contains duplicate product ids';
  end if;

  insert into public.orders (
    user_id,
    status,
    email,
    currency,
    subtotal,
    total,
    stripe_checkout_session_id,
    stripe_payment_intent_id,
    stripe_customer_id,
    coupon_code,
    coupon_discount_amount,
    order_bump_product_id,
    order_bump_discount_amount,
    utm_source,
    utm_medium,
    utm_campaign,
    utm_content,
    utm_term,
    referrer,
    landing_page,
    digital_delivery_consent_at,
    terms_version
  )
  values (
    p_user_id,
    'fulfilled',
    lower(btrim(p_email)),
    upper(coalesce(nullif(btrim(p_currency), ''), 'PLN')),
    p_subtotal,
    p_total,
    p_stripe_checkout_session_id,
    p_stripe_payment_intent_id,
    p_stripe_customer_id,
    nullif(btrim(p_coupon_code), ''),
    greatest(coalesce(p_coupon_discount_amount, 0), 0),
    p_order_bump_product_id,
    greatest(coalesce(p_order_bump_discount_amount, 0), 0),
    nullif(btrim(p_utm_source), ''),
    nullif(btrim(p_utm_medium), ''),
    nullif(btrim(p_utm_campaign), ''),
    nullif(btrim(p_utm_content), ''),
    nullif(btrim(p_utm_term), ''),
    nullif(btrim(p_referrer), ''),
    nullif(btrim(p_landing_page), ''),
    p_digital_delivery_consent_at,
    nullif(btrim(p_terms_version), '')
  )
  on conflict (stripe_checkout_session_id) do nothing
  returning id into v_order_id;

  if v_order_id is not null then
    v_was_created := true;
  else
    select
      existing.id,
      existing.user_id,
      existing.total,
      existing.stripe_payment_intent_id
    into
      v_order_id,
      v_existing_user_id,
      v_existing_total,
      v_existing_payment_intent_id
    from public.orders as existing
    where existing.stripe_checkout_session_id = p_stripe_checkout_session_id;

    if v_order_id is null then
      raise exception 'Could not create or find checkout order';
    end if;

    if v_existing_user_id is distinct from p_user_id
      or v_existing_total is distinct from p_total
      or (
        v_existing_payment_intent_id is not null
        and p_stripe_payment_intent_id is not null
        and v_existing_payment_intent_id is distinct from p_stripe_payment_intent_id
      )
    then
      raise exception 'Existing order does not match paid Checkout Session';
    end if;

    update public.orders
    set
      status = 'fulfilled',
      stripe_payment_intent_id = coalesce(stripe_payment_intent_id, p_stripe_payment_intent_id),
      stripe_customer_id = coalesce(stripe_customer_id, p_stripe_customer_id),
      digital_delivery_consent_at = coalesce(
        digital_delivery_consent_at,
        p_digital_delivery_consent_at
      ),
      terms_version = coalesce(terms_version, nullif(btrim(p_terms_version), ''))
    where id = v_order_id;
  end if;

  insert into public.order_items (
    order_id,
    product_id,
    product_name,
    quantity,
    unit_price
  )
  select
    v_order_id,
    item.product_id,
    item.product_name,
    item.quantity,
    item.unit_price
  from jsonb_to_recordset(p_items) as item(
    product_id uuid,
    product_name text,
    quantity integer,
    unit_price integer
  )
  on conflict (order_id, product_id) do update
  set
    product_name = excluded.product_name,
    quantity = excluded.quantity,
    unit_price = excluded.unit_price;

  insert into public.library_items(user_id, product_id, order_id)
  select p_user_id, item.product_id, v_order_id
  from jsonb_to_recordset(p_items) as item(product_id uuid)
  on conflict (user_id, product_id) do update
  set order_id = excluded.order_id;

  if nullif(btrim(p_event_id), '') is not null then
    insert into public.stripe_webhook_events(id, event_type, checkout_session_id)
    values (
      p_event_id,
      coalesce(nullif(btrim(p_event_type), ''), 'checkout.session.completed'),
      p_stripe_checkout_session_id
    )
    on conflict (id) do nothing;
  end if;

  return query select v_order_id, v_was_created;
end;
$$;

revoke all on function public.fulfill_stripe_checkout_order(
  uuid, text, text, integer, integer, text, text, text, text, integer, uuid,
  integer, text, text, text, text, text, text, text, timestamptz, text, jsonb,
  text, text
) from public, anon, authenticated;

grant execute on function public.fulfill_stripe_checkout_order(
  uuid, text, text, integer, integer, text, text, text, text, integer, uuid,
  integer, text, text, text, text, text, text, text, timestamptz, text, jsonb,
  text, text
) to service_role;

-- is_admin() is intentionally available to authenticated users because RLS
-- policies call it. Anonymous callers do not need direct RPC access.
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

insert into public.site_settings(key, value)
values
  ('business_name', 'Paweł Tokarski'),
  ('business_address', 'Bukowińska 17/110, 02-703 Warszawa'),
  ('business_phone', '+48 506 710 360')
on conflict (key) do update
set value = excluded.value;
