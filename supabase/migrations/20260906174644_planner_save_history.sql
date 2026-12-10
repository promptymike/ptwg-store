-- Retain the previous 50 distinct saves per planner, including legacy clients.
-- Private schema: this table is not exposed through the public Data API.
create table if not exists private.planner_save_history (
  id uuid primary key default gen_random_uuid(),
  instance_id uuid not null references public.planner_instances(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  data jsonb not null,
  version integer not null,
  archived_at timestamptz not null default now()
);
alter table private.planner_save_history enable row level security;
revoke all on private.planner_save_history from public, anon, authenticated;
create index if not exists planner_save_history_instance_version
  on private.planner_save_history(instance_id, version desc);

create or replace function private.archive_planner_save()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The trigger owns its input; it accepts no user-selected row or account.
  if old.data is distinct from new.data then
    insert into private.planner_save_history(instance_id, user_id, product_id, data, version)
      values(old.id, old.user_id, old.product_id, old.data, old.version);
    delete from private.planner_save_history
      where instance_id = old.id and id in (
        select id from private.planner_save_history where instance_id = old.id
        order by version desc, archived_at desc, id desc offset 50
      );
  end if;
  -- Legacy clients used a read-then-upsert; never allow the version to go back.
  new.version := greatest(old.version + 1, coalesce(new.version, 0));
  return new;
end;
$$;
revoke all on function private.archive_planner_save() from public, anon, authenticated;
drop trigger if exists archive_planner_save on public.planner_instances;
create trigger archive_planner_save before update on public.planner_instances
  for each row execute function private.archive_planner_save();
