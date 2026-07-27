-- Durable e-mail delivery for transactional and lifecycle messages.
-- The public schema is used because Supabase exposes it to PostgREST, but RLS
-- is enabled and no client policies are granted. Only the service role may
-- enqueue messages or process provider events.

create table if not exists public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  message_key text not null unique,
  message_type text not null,
  recipient_email text not null,
  recipient_user_id uuid references auth.users (id) on delete set null,
  order_id uuid references public.orders (id) on delete set null,
  support_request_id uuid references public.support_requests (id) on delete set null,
  subject text not null,
  html_body text not null,
  text_body text,
  reply_to text,
  tags jsonb not null default '[]'::jsonb,
  status text not null default 'pending'
    check (status in (
      'pending',
      'sending',
      'sent',
      'delivered',
      'delayed',
      'failed',
      'bounced',
      'complained',
      'suppressed',
      'cancelled'
    )),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 6 check (max_attempts between 1 and 20),
  next_attempt_at timestamptz not null default timezone('utc', now()),
  last_attempt_at timestamptz,
  last_error text,
  resend_email_id text unique,
  provider_event_at timestamptz,
  sent_at timestamptz,
  delivered_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists email_outbox_pending_idx
on public.email_outbox (next_attempt_at, created_at)
where status in ('pending', 'failed', 'delayed');

create index if not exists email_outbox_recipient_user_idx
on public.email_outbox (recipient_user_id, created_at desc)
where recipient_user_id is not null;

create index if not exists email_outbox_order_idx
on public.email_outbox (order_id, created_at desc)
where order_id is not null;

drop trigger if exists set_email_outbox_updated_at on public.email_outbox;
create trigger set_email_outbox_updated_at
before update on public.email_outbox
for each row
execute procedure public.set_updated_at();

alter table public.email_outbox enable row level security;
revoke all on table public.email_outbox from anon, authenticated;

create table if not exists public.email_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider_event_id text not null unique,
  event_type text not null,
  resend_email_id text,
  payload jsonb not null,
  processed_at timestamptz not null default timezone('utc', now())
);

create index if not exists email_webhook_events_email_idx
on public.email_webhook_events (resend_email_id, processed_at desc)
where resend_email_id is not null;

alter table public.email_webhook_events enable row level security;
revoke all on table public.email_webhook_events from anon, authenticated;

alter table public.newsletter_subscribers
  add column if not exists unsubscribe_token uuid not null default gen_random_uuid();

create unique index if not exists newsletter_subscribers_unsubscribe_token_idx
on public.newsletter_subscribers (unsubscribe_token);

-- The abandoned-cart campaign references this code. Keep its availability in
-- the same migration as the delivery system so no message can advertise a
-- code that does not exist after deployment.
insert into public.coupon_codes (
  code,
  label,
  percent_off,
  starts_at,
  expires_at,
  max_redemptions,
  is_active
)
values (
  'WRACAM10',
  'Powrót do porzuconego koszyka -10%',
  10,
  timezone('utc', now()),
  null,
  null,
  true
)
on conflict (code) do update
set
  label = excluded.label,
  percent_off = excluded.percent_off,
  is_active = true,
  updated_at = timezone('utc', now());
