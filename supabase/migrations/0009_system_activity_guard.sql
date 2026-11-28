-- Prevent authenticated clients from spoofing internal system activity events.
create or replace function public.prevent_authenticated_system_activity()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if new.type = 'SYSTEM' and current_user = 'authenticated' then
    raise exception 'System activities can only be written by trusted server processes'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists activities_system_event_guard on public.activities;
create trigger activities_system_event_guard
before insert on public.activities
for each row execute function public.prevent_authenticated_system_activity();
