-- Keep the privileged admin lookup available to RLS without exposing it as a
-- callable function through the public Data API schema.
create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'::public.user_role
  );
$$;

revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated, service_role;

-- Preserve every existing policy exactly and only qualify the helper function.
do $$
declare
  policy_row record;
  statement text;
begin
  for policy_row in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where coalesce(qual, '') like '%is_admin()%'
       or coalesce(with_check, '') like '%is_admin()%'
  loop
    statement := format(
      'alter policy %I on %I.%I',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename
    );

    if policy_row.qual is not null then
      statement := statement || format(
        ' using (%s)',
        replace(policy_row.qual, 'is_admin()', 'private.is_admin()')
      );
    end if;

    if policy_row.with_check is not null then
      statement := statement || format(
        ' with check (%s)',
        replace(policy_row.with_check, 'is_admin()', 'private.is_admin()')
      );
    end if;

    execute statement;
  end loop;
end
$$;

-- Trigger functions keep their SQL body when dependencies are renamed. Update
-- the profile guard before removing the old helper so Auth verification and
-- admin-created users cannot call the stale public function.
create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    new.email = old.email;
    new.role = old.role;
  end if;

  return new;
end;
$$;

revoke all on function public.is_admin() from public, anon, authenticated;
drop function public.is_admin();
