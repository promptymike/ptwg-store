-- Additive, isolated Pro storage. Existing planner data is not modified.
create table public.finance_pro_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id text not null unique,
  subscription_id text unique,
  status text not null default 'inactive',
  period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  synced_at timestamptz not null default now()
);
create table public.finance_pro_documents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0 check (revision >= 0),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);
create table public.finance_pro_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  revision bigint not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  primary key(user_id, revision)
);
create table public.finance_pro_ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null,
  used integer not null default 0 check (used >= 0),
  minute timestamptz not null default now(),
  minute_used integer not null default 0,
  primary key(user_id, month)
);
alter table public.finance_pro_accounts enable row level security;
alter table public.finance_pro_documents enable row level security;
alter table public.finance_pro_history enable row level security;
alter table public.finance_pro_ai_usage enable row level security;
revoke all on public.finance_pro_accounts, public.finance_pro_documents, public.finance_pro_history, public.finance_pro_ai_usage from anon, authenticated;
grant select on public.finance_pro_accounts, public.finance_pro_documents, public.finance_pro_history, public.finance_pro_ai_usage to authenticated;
grant all on public.finance_pro_accounts, public.finance_pro_documents, public.finance_pro_history, public.finance_pro_ai_usage to service_role;
create policy own_pro_account on public.finance_pro_accounts for select to authenticated using ((select auth.uid())=user_id);
create policy own_pro_document on public.finance_pro_documents for select to authenticated using ((select auth.uid())=user_id);
create policy own_pro_history on public.finance_pro_history for select to authenticated using ((select auth.uid())=user_id);
create policy own_pro_usage on public.finance_pro_ai_usage for select to authenticated using ((select auth.uid())=user_id);

-- Atomic optimistic concurrency. Only the authenticated application server may call.
create function public.finance_pro_save(p_user uuid, p_revision bigint, p_data jsonb)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare current_revision bigint; next_revision bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 81));
  select revision into current_revision from public.finance_pro_documents where user_id=p_user for update;
  current_revision := coalesce(current_revision,0);
  if current_revision <> p_revision then return -1; end if;
  if octet_length(p_data::text)>2000000 or jsonb_typeof(p_data)<>'object' then raise exception 'invalid document'; end if;
  next_revision := current_revision+1;
  insert into public.finance_pro_history(user_id,revision,data)
    select user_id,revision,data from public.finance_pro_documents where user_id=p_user;
  insert into public.finance_pro_documents(user_id,revision,data) values(p_user,next_revision,jsonb_set(p_data,'{revision}',to_jsonb(next_revision)))
    on conflict(user_id) do update set revision=excluded.revision,data=excluded.data,updated_at=now();
  delete from public.finance_pro_history where user_id=p_user and revision < next_revision-20;
  return next_revision;
end $$;
revoke all on function public.finance_pro_save(uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.finance_pro_save(uuid,bigint,jsonb) to service_role;

create function public.finance_pro_use_ai(p_user uuid) returns integer
language plpgsql security invoker set search_path = '' as $$
declare remaining integer;
begin
  insert into public.finance_pro_ai_usage(user_id,month) values(p_user,date_trunc('month',now() at time zone 'Europe/Warsaw')::date) on conflict do nothing;
  update public.finance_pro_ai_usage set used=used+1,
    minute_used=case when minute < now()-interval '1 minute' then 1 else minute_used+1 end,
    minute=case when minute < now()-interval '1 minute' then now() else minute end
  where user_id=p_user and month=date_trunc('month',now() at time zone 'Europe/Warsaw')::date
    and used<150 and (minute<now()-interval '1 minute' or minute_used<10)
  returning 150-used into remaining;
  return coalesce(remaining,-1);
end $$;
revoke all on function public.finance_pro_use_ai(uuid) from public,anon,authenticated;
grant execute on function public.finance_pro_use_ai(uuid) to service_role;
