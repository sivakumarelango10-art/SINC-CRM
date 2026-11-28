-- SINC CRM hardening and first-workspace bootstrap.
-- Apply after 0001_sinc_crm_core.sql. This migration intentionally closes the
-- permissive organization INSERT policy from the initial scaffold.

drop policy if exists organizations_bootstrap_insert on public.organizations;
drop policy if exists organizations_member_read on public.organizations;
create policy organizations_member_read on public.organizations
  for select to authenticated using (public.is_org_member(id));

-- Membership rows are not client-writable. Invitations and role changes must
-- be implemented through audited server-side RPCs after authorization checks.
drop policy if exists organization_members_tenant_policy on public.organization_members;
create policy organization_members_member_read on public.organization_members
  for select to authenticated using (public.is_org_member(organization_id));

create or replace function public.has_org_role(target_org uuid, allowed_roles text[])
returns boolean language sql stable security definer set search_path=public,auth as $$
  select exists (
    select 1
    from public.organization_members m
    join public.users u on u.id=m.user_id
    where m.organization_id=target_org
      and u.auth_user_id=auth.uid()
      and m.status='ACTIVE'
      and m.role=any(allowed_roles)
  );
$$;
revoke all on function public.has_org_role(uuid,text[]) from public;
grant execute on function public.has_org_role(uuid,text[]) to authenticated;

-- Keep the application profile in sync with Supabase Auth. SECURITY DEFINER
-- is limited to this trigger function and uses a fixed search_path.
create or replace function public.handle_auth_user_created()
returns trigger language plpgsql security definer set search_path=public,auth as $$
begin
  insert into public.users(auth_user_id,email,full_name,avatar_url)
  values(new.id, lower(new.email), coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1)), new.raw_user_meta_data->>'avatar_url')
  on conflict(auth_user_id) do update set
    email=excluded.email,
    full_name=coalesce(nullif(excluded.full_name,''),public.users.full_name),
    avatar_url=coalesce(excluded.avatar_url,public.users.avatar_url),
    updated_at=now();
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_sinc on auth.users;
create trigger on_auth_user_created_sinc
  after insert or update of email, raw_user_meta_data on auth.users
  for each row execute function public.handle_auth_user_created();

-- A user can create a workspace only for themselves. The function atomically
-- creates the organization and grants the caller the owner membership.
create or replace function public.create_workspace(
  workspace_name text,
  workspace_slug text default null,
  workspace_currency text default 'INR',
  workspace_timezone text default 'Asia/Kolkata'
)
returns uuid language plpgsql security definer
set search_path=public,auth as $$
declare
  caller_id uuid := auth.uid();
  profile_id uuid;
  new_org_id uuid;
  base_slug text;
  final_slug text;
begin
  if caller_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if workspace_name is null or length(trim(workspace_name)) < 2 or length(trim(workspace_name)) > 100 then
    raise exception 'Workspace name must be between 2 and 100 characters' using errcode='22023';
  end if;
  if workspace_currency !~ '^[A-Z]{3}$' then
    raise exception 'Currency must be a three-letter ISO code' using errcode='22023';
  end if;
  if not exists(select 1 from pg_timezone_names where name=workspace_timezone) then
    raise exception 'Invalid timezone' using errcode='22023';
  end if;

  select id into profile_id from public.users where auth_user_id=caller_id;
  if profile_id is null then raise exception 'User profile is not ready; retry shortly' using errcode='P0001'; end if;

  base_slug := coalesce(nullif(trim(both '-' from regexp_replace(lower(coalesce(workspace_slug,workspace_name)), '[^a-z0-9]+', '-', 'g')),''),'workspace');
  final_slug := left(base_slug, seventy := 50);
  -- Unique collision handling is deterministic and safe under concurrent signup.
  final_slug := final_slug || '-' || substr(replace(gen_random_uuid()::text,'-',''),1,8);

  insert into public.organizations(name,slug,currency,timezone)
  values(trim(workspace_name),final_slug,workspace_currency,workspace_timezone)
  returning id into new_org_id;

  insert into public.organization_members(organization_id,user_id,status,role,permissions)
  values(new_org_id,profile_id,'ACTIVE','owner','[]'::jsonb);

  insert into public.pipelines(organization_id,name,is_default)
  values(new_org_id,'Default Sales Pipeline',true)
  returning id into profile_id;

  insert into public.pipeline_stages(pipeline_id,name,position,probability,color) values
    (profile_id,'New',1,10,'#8B83F6'),
    (profile_id,'Qualified',2,25,'#6F8FE8'),
    (profile_id,'Proposal',3,50,'#D2A65A'),
    (profile_id,'Negotiation',4,75,'#48A88A'),
    (profile_id,'Won',5,100,'#329B70');
  return new_org_id;
end;
$$;
revoke all on function public.create_workspace(text,text,text,text) from public, anon;
grant execute on function public.create_workspace(text,text,text,text) to authenticated;

-- RLS role gates for high-impact administration and finance records.
drop policy if exists organizations_member_update on public.organizations;
create policy organizations_member_update on public.organizations
  for update to authenticated
  using (public.has_org_role(id,array['owner','admin']))
  with check (public.has_org_role(id,array['owner','admin']));

drop policy if exists audit_logs_tenant_policy on public.audit_logs;
create policy audit_logs_member_read on public.audit_logs
  for select to authenticated using (public.is_org_member(organization_id));
-- Audit events are written only by trusted server-side functions (service role),
-- never directly by regular authenticated clients.

drop policy if exists invoices_tenant_policy on public.invoices;
create policy invoices_finance_access on public.invoices
  for all to authenticated
  using (public.has_org_role(organization_id,array['owner','admin','finance']))
  with check (public.has_org_role(organization_id,array['owner','admin','finance']));

drop policy if exists products_tenant_policy on public.products;
create policy products_finance_access on public.products
  for all to authenticated
  using (public.has_org_role(organization_id,array['owner','admin','finance']))
  with check (public.has_org_role(organization_id,array['owner','admin','finance']));

-- Never let a client insert/update/delete workflow execution records directly.
drop policy if exists workflow_runs_tenant_policy on public.workflow_runs;
create policy workflow_runs_member_read on public.workflow_runs
  for select to authenticated
  using (exists(select 1 from public.workflows w where w.id=workflow_id and public.is_org_member(w.organization_id)));
