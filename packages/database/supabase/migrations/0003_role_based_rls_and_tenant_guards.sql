-- Least-privilege RLS policies for CRM operations.
-- Run after 0002_security_and_workspace_bootstrap.sql.
-- Helper is SECURITY DEFINER with a fixed search_path and returns only a boolean.
create or replace function public.has_org_role(target_org uuid, allowed_roles text[])
returns boolean language sql stable security definer set search_path=public,auth as $$
 select exists(select 1 from public.organization_members m join public.users u on u.id=m.user_id
  where m.organization_id=target_org and u.auth_user_id=auth.uid() and m.status='ACTIVE' and m.role=any(allowed_roles));
$$;
revoke all on function public.has_org_role(uuid,text[]) from public;
grant execute on function public.has_org_role(uuid,text[]) to authenticated;

-- Replace broad member-wide CRUD policies with role-aware actions.
drop policy if exists companies_tenant_policy on public.companies;
create policy companies_read on public.companies for select to authenticated using(public.is_org_member(organization_id));
create policy companies_write on public.companies for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin','manager','sales']));
create policy companies_update on public.companies for update to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager','sales'])) with check(public.has_org_role(organization_id,array['owner','admin','manager','sales']));
create policy companies_delete on public.companies for delete to authenticated using(public.has_org_role(organization_id,array['owner','admin']));

drop policy if exists contacts_tenant_policy on public.contacts;
create policy contacts_read on public.contacts for select to authenticated using(public.is_org_member(organization_id));
create policy contacts_insert on public.contacts for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin','manager','sales']));
create policy contacts_update on public.contacts for update to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager','sales'])) with check(public.has_org_role(organization_id,array['owner','admin','manager','sales']));
create policy contacts_delete on public.contacts for delete to authenticated using(public.has_org_role(organization_id,array['owner','admin']));

drop policy if exists leads_tenant_policy on public.leads;
create policy leads_read on public.leads for select to authenticated using(public.is_org_member(organization_id));
create policy leads_insert on public.leads for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin','manager','sales','marketing']));
create policy leads_update on public.leads for update to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager','sales','marketing'])) with check(public.has_org_role(organization_id,array['owner','admin','manager','sales','marketing']));
create policy leads_delete on public.leads for delete to authenticated using(public.has_org_role(organization_id,array['owner','admin']));

drop policy if exists deals_tenant_policy on public.deals;
create policy deals_read on public.deals for select to authenticated using(public.is_org_member(organization_id));
create policy deals_insert on public.deals for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin','manager','sales']));
create policy deals_update on public.deals for update to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager','sales'])) with check(public.has_org_role(organization_id,array['owner','admin','manager','sales']));
create policy deals_delete on public.deals for delete to authenticated using(public.has_org_role(organization_id,array['owner','admin']));

drop policy if exists tasks_tenant_policy on public.tasks;
create policy tasks_read on public.tasks for select to authenticated using(public.is_org_member(organization_id));
create policy tasks_insert on public.tasks for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin','manager','sales','support']));
create policy tasks_update on public.tasks for update to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager','sales','support'])) with check(public.has_org_role(organization_id,array['owner','admin','manager','sales','support']));
create policy tasks_delete on public.tasks for delete to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager']));

drop policy if exists activities_tenant_policy on public.activities;
create policy activities_read on public.activities for select to authenticated using(public.is_org_member(organization_id));
create policy activities_insert on public.activities for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin','manager','sales','support']));

drop policy if exists notes_tenant_policy on public.notes;
create policy notes_read on public.notes for select to authenticated using(public.is_org_member(organization_id));
create policy notes_insert on public.notes for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin','manager','sales','support']));

drop policy if exists teams_tenant_policy on public.teams;
create policy teams_read on public.teams for select to authenticated using(public.is_org_member(organization_id));
create policy teams_manage on public.teams for all to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager'])) with check(public.has_org_role(organization_id,array['owner','admin','manager']));

drop policy if exists pipelines_tenant_policy on public.pipelines;
create policy pipelines_read on public.pipelines for select to authenticated using(public.is_org_member(organization_id));
create policy pipelines_manage on public.pipelines for all to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager'])) with check(public.has_org_role(organization_id,array['owner','admin','manager']));

drop policy if exists tags_tenant_policy on public.tags;
create policy tags_read on public.tags for select to authenticated using(public.is_org_member(organization_id));
create policy tags_manage on public.tags for all to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager'])) with check(public.has_org_role(organization_id,array['owner','admin','manager']));

drop policy if exists custom_fields_tenant_policy on public.custom_fields;
create policy custom_fields_read on public.custom_fields for select to authenticated using(public.is_org_member(organization_id));
create policy custom_fields_manage on public.custom_fields for all to authenticated using(public.has_org_role(organization_id,array['owner','admin'])) with check(public.has_org_role(organization_id,array['owner','admin']));

drop policy if exists workflows_tenant_policy on public.workflows;
create policy workflows_read on public.workflows for select to authenticated using(public.is_org_member(organization_id));
create policy workflows_manage on public.workflows for all to authenticated using(public.has_org_role(organization_id,array['owner','admin'])) with check(public.has_org_role(organization_id,array['owner','admin']));

drop policy if exists tickets_tenant_policy on public.tickets;
create policy tickets_read on public.tickets for select to authenticated using(public.is_org_member(organization_id));
create policy tickets_manage on public.tickets for all to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager','support'])) with check(public.has_org_role(organization_id,array['owner','admin','manager','support']));

drop policy if exists notifications_tenant_policy on public.notifications;
create policy notifications_read_own on public.notifications for select to authenticated using(
 public.is_org_member(organization_id) and exists(select 1 from public.users u where u.id=user_id and u.auth_user_id=auth.uid()));
create policy notifications_update_own on public.notifications for update to authenticated using(
 public.is_org_member(organization_id) and exists(select 1 from public.users u where u.id=user_id and u.auth_user_id=auth.uid()))
 with check(public.is_org_member(organization_id) and exists(select 1 from public.users u where u.id=user_id and u.auth_user_id=auth.uid()));

-- Enforce same-tenant foreign references even when the caller belongs to multiple tenants.
create or replace function public.assert_contact_company_tenant()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.company_id is not null and not exists(select 1 from public.companies c where c.id=new.company_id and c.organization_id=new.organization_id) then
  raise exception 'Company must belong to the same workspace' using errcode='23514';
 end if;
 return new;
end;
$$;
create trigger contacts_company_tenant_check before insert or update of company_id,organization_id on public.contacts
 for each row execute function public.assert_contact_company_tenant();

create or replace function public.assert_lead_contact_tenant()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.contact_id is not null and not exists(select 1 from public.contacts c where c.id=new.contact_id and c.organization_id=new.organization_id) then
  raise exception 'Contact must belong to the same workspace' using errcode='23514';
 end if;
 return new;
end;
$$;
create trigger leads_contact_tenant_check before insert or update of contact_id,organization_id on public.leads
 for each row execute function public.assert_lead_contact_tenant();

create or replace function public.assert_deal_tenant()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from public.pipelines p join public.pipeline_stages s on s.pipeline_id=p.id
   where p.id=new.pipeline_id and p.organization_id=new.organization_id and s.id=new.stage_id) then
  raise exception 'Pipeline and stage must belong to this workspace and selected pipeline' using errcode='23514';
 end if;
 if new.company_id is not null and not exists(select 1 from public.companies c where c.id=new.company_id and c.organization_id=new.organization_id) then
  raise exception 'Company must belong to the same workspace' using errcode='23514';
 end if;
 if new.lead_id is not null and not exists(select 1 from public.leads l where l.id=new.lead_id and l.organization_id=new.organization_id) then
  raise exception 'Lead must belong to the same workspace' using errcode='23514';
 end if;
 return new;
end;
$$;
create trigger deals_tenant_reference_check before insert or update of pipeline_id,stage_id,company_id,lead_id,organization_id on public.deals
 for each row execute function public.assert_deal_tenant();

-- Security definer trigger functions are not executable as general RPC endpoints.
revoke all on function public.assert_contact_company_tenant() from public,anon,authenticated;
revoke all on function public.assert_lead_contact_tenant() from public,anon,authenticated;
revoke all on function public.assert_deal_tenant() from public,anon,authenticated;
