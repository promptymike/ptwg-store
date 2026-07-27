alter table public.email_outbox
  add column if not exists headers jsonb not null default '{}'::jsonb;
