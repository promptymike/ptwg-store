-- Persistent Stripe catalog mapping for every live product and bundle.
alter table public.products
  add column if not exists stripe_product_id text,
  add column if not exists stripe_price_id text;

alter table public.bundles
  add column if not exists stripe_product_id text,
  add column if not exists stripe_price_id text;

alter table public.products
  drop constraint if exists products_stripe_product_id_format,
  add constraint products_stripe_product_id_format
    check (stripe_product_id is null or stripe_product_id ~ '^prod_[A-Za-z0-9]+$'),
  drop constraint if exists products_stripe_price_id_format,
  add constraint products_stripe_price_id_format
    check (stripe_price_id is null or stripe_price_id ~ '^price_[A-Za-z0-9]+$');

alter table public.bundles
  drop constraint if exists bundles_stripe_product_id_format,
  add constraint bundles_stripe_product_id_format
    check (stripe_product_id is null or stripe_product_id ~ '^prod_[A-Za-z0-9]+$'),
  drop constraint if exists bundles_stripe_price_id_format,
  add constraint bundles_stripe_price_id_format
    check (stripe_price_id is null or stripe_price_id ~ '^price_[A-Za-z0-9]+$');

create unique index if not exists products_stripe_product_id_key
  on public.products (stripe_product_id)
  where stripe_product_id is not null;

create unique index if not exists products_stripe_price_id_key
  on public.products (stripe_price_id)
  where stripe_price_id is not null;

create unique index if not exists bundles_stripe_product_id_key
  on public.bundles (stripe_product_id)
  where stripe_product_id is not null;

create unique index if not exists bundles_stripe_price_id_key
  on public.bundles (stripe_price_id)
  where stripe_price_id is not null;

comment on column public.products.stripe_product_id is
  'Live or sandbox Stripe Product backing this store product.';

comment on column public.products.stripe_price_id is
  'Active one-time PLN Stripe Price matching the current store price.';

comment on column public.bundles.stripe_product_id is
  'Live or sandbox Stripe Product backing this bundle.';

comment on column public.bundles.stripe_price_id is
  'Active one-time PLN Stripe Price matching the current bundle price.';
