-- Commercial-readiness hardening:
-- 1. Public catalogue policies must never call an admin-only function.
-- 2. Public Data API grants are explicit.
-- 3. Merchandising claims are reset until backed by real transactions.
-- 4. Rate limits are shared by all serverless instances.

drop policy if exists "categories_public_read_active" on public.categories;
create policy "categories_public_read_active"
on public.categories
for select
to anon, authenticated
using (is_active = true);

drop policy if exists "products_public_read_active" on public.products;
drop policy if exists "products_public_read_published" on public.products;
create policy "products_public_read_published"
on public.products
for select
to anon, authenticated
using (is_active = true and status = 'published');

drop policy if exists "product_previews_public_read_when_product_visible"
  on public.product_previews;
create policy "product_previews_public_read_when_product_visible"
on public.product_previews
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.products
    where products.id = product_previews.product_id
      and products.is_active = true
      and products.status = 'published'
  )
);

drop policy if exists "site_sections_public_read" on public.site_sections;
create policy "site_sections_public_read"
on public.site_sections
for select
to anon, authenticated
using (is_published = true);

drop policy if exists "content_pages_public_read" on public.content_pages;
create policy "content_pages_public_read"
on public.content_pages
for select
to anon, authenticated
using (is_published = true);

drop policy if exists "faq_items_public_read" on public.faq_items;
create policy "faq_items_public_read"
on public.faq_items
for select
to anon, authenticated
using (is_published = true);

-- Testimonials stay available to administrators, but are deliberately not
-- part of the public storefront until the business has genuine social proof.
update public.testimonials
set is_published = false
where is_published = true;

revoke select on table public.testimonials from anon;

grant usage on schema public to anon, authenticated;
grant select on table
  public.categories,
  public.products,
  public.product_previews,
  public.bundles,
  public.bundle_products,
  public.site_sections,
  public.content_pages,
  public.faq_items,
  public.site_settings
to anon, authenticated;

-- Remove manually curated popularity and review-like claims. The application
-- calculates its future popularity ranking from fulfilled order items.
update public.products
set
  bestseller = false,
  badge = case when badge = 'bestseller' then null else badge end,
  rating = 0,
  sales_label = ''
where bestseller = true
   or badge = 'bestseller'
   or rating <> 0
   or sales_label <> '';

create index if not exists support_requests_user_id_idx
  on public.support_requests (user_id);

alter table public.newsletter_subscribers
  add column if not exists consented_at timestamp with time zone,
  add column if not exists consent_version text;

create table if not exists public.rate_limit_buckets (
  scope text not null,
  key_hash text not null,
  window_started_at timestamp with time zone not null default now(),
  request_count integer not null default 1 check (request_count > 0),
  primary key (scope, key_hash)
);

alter table public.rate_limit_buckets enable row level security;
revoke all on table public.rate_limit_buckets from public, anon, authenticated;
grant select, insert, update, delete on table public.rate_limit_buckets
  to service_role;

create or replace function public.consume_rate_limit(
  p_scope text,
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  retry_after_seconds integer
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_now timestamp with time zone := clock_timestamp();
  v_bucket public.rate_limit_buckets%rowtype;
begin
  if p_scope is null
    or p_scope = ''
    or p_key_hash is null
    or p_key_hash = ''
    or p_limit < 1
    or p_window_seconds < 1
  then
    raise exception 'Invalid rate-limit arguments';
  end if;

  insert into public.rate_limit_buckets (
    scope,
    key_hash,
    window_started_at,
    request_count
  )
  values (
    p_scope,
    p_key_hash,
    v_now,
    1
  )
  on conflict (scope, key_hash) do update
  set
    window_started_at = case
      when rate_limit_buckets.window_started_at
        + make_interval(secs => p_window_seconds) <= v_now
      then v_now
      else rate_limit_buckets.window_started_at
    end,
    request_count = case
      when rate_limit_buckets.window_started_at
        + make_interval(secs => p_window_seconds) <= v_now
      then 1
      else rate_limit_buckets.request_count + 1
    end
  returning * into v_bucket;

  allowed := v_bucket.request_count <= p_limit;
  retry_after_seconds := case
    when allowed then 0
    else greatest(
      1,
      ceil(
        extract(
          epoch from (
            v_bucket.window_started_at
              + make_interval(secs => p_window_seconds)
              - v_now
          )
        )
      )::integer
    )
  end;

  return next;
end;
$$;

revoke all on function public.consume_rate_limit(text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, text, integer, integer)
  to service_role;
