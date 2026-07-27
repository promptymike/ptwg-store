-- Follow-up for databases where the private admin helper migration was already
-- applied before the trigger-function dependency was discovered.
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
