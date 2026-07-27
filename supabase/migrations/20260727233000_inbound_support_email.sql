-- Store mail received by Resend and connect it to the existing helpdesk.
-- Reads and writes are service-role only; the admin UI loads the data server-side.

create table if not exists public.inbound_emails (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  provider_event_id text not null unique,
  resend_email_id text not null unique,
  message_id text,
  sender_email text not null,
  sender_name text,
  recipients text[] not null default '{}',
  subject text not null default '',
  text_body text,
  html_body text,
  headers jsonb not null default '{}'::jsonb,
  attachments jsonb not null default '[]'::jsonb,
  support_request_id uuid references public.support_requests(id) on delete set null,
  processing_status text not null default 'processing'
    check (processing_status in ('processing', 'processed', 'ignored', 'failed')),
  processing_error text,
  processed_at timestamptz
);

create index if not exists inbound_emails_support_request_idx
  on public.inbound_emails (support_request_id, created_at);

create index if not exists inbound_emails_processing_idx
  on public.inbound_emails (processing_status, updated_at);

alter table public.inbound_emails enable row level security;
revoke all on table public.inbound_emails from anon, authenticated;
