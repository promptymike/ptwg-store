-- Preserve the minimum commercial record after a customer deletes their
-- account. Orders remain for accounting/claims, but are detached from the
-- deleted profile and their contact address is pseudonymised by the worker.

alter table public.orders
  drop constraint if exists orders_user_id_fkey;

alter table public.orders
  alter column user_id drop not null;

alter table public.orders
  add constraint orders_user_id_fkey
  foreign key (user_id)
  references public.profiles (id)
  on delete set null;

alter table public.account_deletion_requests
  drop constraint if exists account_deletion_requests_user_id_fkey;

alter table public.account_deletion_requests
  alter column user_id drop not null;

alter table public.account_deletion_requests
  add constraint account_deletion_requests_user_id_fkey
  foreign key (user_id)
  references auth.users (id)
  on delete set null;

alter table public.account_deletion_requests
  add column if not exists anonymized_subject text;

drop index if exists public.account_deletion_requests_one_active_idx;
create unique index account_deletion_requests_one_active_idx
on public.account_deletion_requests (user_id)
where user_id is not null and status in ('requested', 'processing');
