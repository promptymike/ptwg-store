-- Customer self-service and payment exception metadata. These columns retain
-- the commercial order while allowing the authentication account itself to
-- be removed or anonymised under the account-deletion workflow.

create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null,
  status text not null default 'requested'
    check (status in ('requested', 'cancelled', 'processing', 'completed', 'rejected')),
  requested_at timestamptz not null default timezone('utc', now()),
  scheduled_for timestamptz not null default (timezone('utc', now()) + interval '14 days'),
  completed_at timestamptz,
  cancelled_at timestamptz,
  reason text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists account_deletion_requests_one_active_idx
on public.account_deletion_requests (user_id)
where status in ('requested', 'processing');

drop trigger if exists set_account_deletion_requests_updated_at
on public.account_deletion_requests;
create trigger set_account_deletion_requests_updated_at
before update on public.account_deletion_requests
for each row
execute procedure public.set_updated_at();

alter table public.account_deletion_requests enable row level security;

drop policy if exists "account_deletion_requests_select_own"
on public.account_deletion_requests;
create policy "account_deletion_requests_select_own"
on public.account_deletion_requests
for select
to authenticated
using ((select auth.uid()) = user_id);

-- Writes go through authenticated server actions using the service role.
revoke insert, update, delete on table public.account_deletion_requests
from anon, authenticated;

alter table public.orders
  add column if not exists payment_failed_at timestamptz,
  add column if not exists payment_failure_reason text,
  add column if not exists stripe_dispute_id text,
  add column if not exists dispute_status text,
  add column if not exists disputed_at timestamptz,
  add column if not exists dispute_resolved_at timestamptz;

create index if not exists orders_stripe_dispute_id_idx
on public.orders (stripe_dispute_id)
where stripe_dispute_id is not null;
