-- Enforce module read permission before resolving linked deals on activities
-- and align activity system-event guard privileges across trigger functions.

create or replace function public.assert_activity_tenant_refs()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  jwt_claims jsonb := auth.jwt();
  jwt_role text := coalesce(jwt_claims ->> 'role', '');
  caller_auth_id uuid := auth.uid();
begin
  if jwt_role = 'authenticated' then
    if new.actor_id is null or caller_auth_id is null or not exists(
      select 1
      from public.users u
      join public.organization_members m on m.user_id = u.id
      where u.id = new.actor_id
        and u.auth_user_id = caller_auth_id
        and m.organization_id = new.organization_id
        and m.status = 'ACTIVE'
    ) then
      raise exception 'Activity actor must be the authenticated active workspace member' using errcode = '23514';
    end if;

    -- Check permission BEFORE inspecting referenced records so callers without
    -- deals.view cannot probe same-org deal UUIDs via constraint error differences.
    if new.deal_id is not null and not public.has_org_role(
      new.organization_id,
      array['owner','admin','manager','sales','finance','viewer']
    ) then
      raise exception 'Deal access is not permitted for this role' using errcode = '42501';
    end if;

    if new.contact_id is not null and not public.has_org_role(
      new.organization_id,
      array['owner','admin','manager','sales','marketing','support','finance','viewer']
    ) then
      raise exception 'Contact access is not permitted for this role' using errcode = '42501';
    end if;
  elsif jwt_role = 'service_role'
     or (jwt_claims is null and session_user in ('postgres', 'supabase_admin', 'cli_login_postgres')) then
    if new.actor_id is not null and not exists(
      select 1
      from public.organization_members m
      where m.user_id = new.actor_id
        and m.organization_id = new.organization_id
        and m.status = 'ACTIVE'
    ) then
      raise exception 'Activity actor must be a member of this workspace' using errcode = '23514';
    end if;
  else
    raise exception 'Authenticated or trusted service-role context required' using errcode = '42501';
  end if;

  if new.contact_id is not null and not exists(
    select 1 from public.contacts c where c.id = new.contact_id and c.organization_id = new.organization_id
  ) then
    raise exception 'Activity contact must belong to this workspace' using errcode = '23514';
  end if;

  if new.deal_id is not null and not exists(
    select 1 from public.deals d where d.id = new.deal_id and d.organization_id = new.organization_id
  ) then
    raise exception 'Activity deal must belong to this workspace' using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.assert_activity_tenant_refs() from public, anon, authenticated;

-- Cover both INSERT and UPDATE on system activity guard and lock down trigger execute privileges.
create or replace function public.prevent_authenticated_system_activity()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $$
begin
  if new.type = 'SYSTEM' and (
    current_user = 'authenticated'
    or coalesce(auth.jwt() ->> 'role', '') = 'authenticated'
  ) then
    raise exception 'System activities can only be written by trusted server processes'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists activities_system_event_guard on public.activities;
create trigger activities_system_event_guard
before insert or update of type on public.activities
for each row execute function public.prevent_authenticated_system_activity();

revoke all on function public.prevent_authenticated_system_activity() from public, anon, authenticated;
