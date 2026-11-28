-- Align contacts RLS read policy with packages/permissions (marketing has contacts.view),
-- prevent authenticated actor_id spoofing on activities, resolve Supabase RLS performance
-- advisors (initplan & multiple permissive SELECT policies), and add missing FK indexes.

-- 1. Include marketing role in contacts_read (matches packages/permissions contacts.view).
drop policy if exists contacts_read on public.contacts;
create policy contacts_read on public.contacts for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager','sales','marketing','support','finance','viewer']));

-- 2. Prevent authenticated clients from spoofing another member's actor_id on activity inserts/updates.
-- Because SECURITY DEFINER changes current_user to the function owner, check the verified
-- Supabase JWT role claim (auth.jwt() ->> 'role') instead of current_user.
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
 if (auth.jwt() ->> 'role') = 'authenticated' then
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

-- 3. Optimize auth.uid() RLS evaluation per query rather than per row (auth_rls_initplan).
drop policy if exists users_self_read on public.users;
create policy users_self_read on public.users for select to authenticated
 using(auth_user_id = (select auth.uid()));

drop policy if exists users_self_update on public.users;
create policy users_self_update on public.users for update to authenticated
 using(auth_user_id = (select auth.uid()))
 with check(auth_user_id = (select auth.uid()));

drop policy if exists notifications_read_own on public.notifications;
create policy notifications_read_own on public.notifications for select to authenticated
 using(
  public.is_org_member(organization_id)
  and exists(select 1 from public.users u where u.id = user_id and u.auth_user_id = (select auth.uid()))
 );

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications for update to authenticated
 using(
  public.is_org_member(organization_id)
  and exists(select 1 from public.users u where u.id = user_id and u.auth_user_id = (select auth.uid()))
 )
 with check(
  public.is_org_member(organization_id)
  and exists(select 1 from public.users u where u.id = user_id and u.auth_user_id = (select auth.uid()))
 );

-- 4. Avoid overlapping permissive SELECT policies by splitting FOR ALL into INSERT/UPDATE/DELETE.
-- Existing SELECT policies (*_read from 0004/0006) remain intact.
drop policy if exists teams_manage on public.teams;
create policy teams_insert on public.teams for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin','manager']));
create policy teams_update on public.teams for update to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager'])) with check(public.has_org_role(organization_id,array['owner','admin','manager']));
create policy teams_delete on public.teams for delete to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager']));

drop policy if exists pipelines_manage on public.pipelines;
create policy pipelines_insert on public.pipelines for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin','manager']));
create policy pipelines_update on public.pipelines for update to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager'])) with check(public.has_org_role(organization_id,array['owner','admin','manager']));
create policy pipelines_delete on public.pipelines for delete to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager']));

drop policy if exists pipeline_stages_manage on public.pipeline_stages;
create policy pipeline_stages_insert on public.pipeline_stages for insert to authenticated
 with check(exists(select 1 from public.pipelines p where p.id = pipeline_id and public.has_org_role(p.organization_id,array['owner','admin','manager'])));
create policy pipeline_stages_update on public.pipeline_stages for update to authenticated
 using(exists(select 1 from public.pipelines p where p.id = pipeline_id and public.has_org_role(p.organization_id,array['owner','admin','manager'])))
 with check(exists(select 1 from public.pipelines p where p.id = pipeline_id and public.has_org_role(p.organization_id,array['owner','admin','manager'])));
create policy pipeline_stages_delete on public.pipeline_stages for delete to authenticated
 using(exists(select 1 from public.pipelines p where p.id = pipeline_id and public.has_org_role(p.organization_id,array['owner','admin','manager'])));

drop policy if exists tags_manage on public.tags;
create policy tags_insert on public.tags for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin','manager']));
create policy tags_update on public.tags for update to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager'])) with check(public.has_org_role(organization_id,array['owner','admin','manager']));
create policy tags_delete on public.tags for delete to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager']));

drop policy if exists custom_fields_manage on public.custom_fields;
create policy custom_fields_insert on public.custom_fields for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin']));
create policy custom_fields_update on public.custom_fields for update to authenticated using(public.has_org_role(organization_id,array['owner','admin'])) with check(public.has_org_role(organization_id,array['owner','admin']));
create policy custom_fields_delete on public.custom_fields for delete to authenticated using(public.has_org_role(organization_id,array['owner','admin']));

drop policy if exists workflows_manage on public.workflows;
create policy workflows_insert on public.workflows for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin']));
create policy workflows_update on public.workflows for update to authenticated using(public.has_org_role(organization_id,array['owner','admin'])) with check(public.has_org_role(organization_id,array['owner','admin']));
create policy workflows_delete on public.workflows for delete to authenticated using(public.has_org_role(organization_id,array['owner','admin']));

drop policy if exists tickets_manage on public.tickets;
create policy tickets_insert on public.tickets for insert to authenticated with check(public.has_org_role(organization_id,array['owner','admin','manager','support']));
create policy tickets_update on public.tickets for update to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager','support'])) with check(public.has_org_role(organization_id,array['owner','admin','manager','support']));
create policy tickets_delete on public.tickets for delete to authenticated using(public.has_org_role(organization_id,array['owner','admin','manager','support']));

drop policy if exists invoice_items_manage on public.invoice_items;
create policy invoice_items_insert on public.invoice_items for insert to authenticated
 with check(exists(select 1 from public.invoices i where i.id = invoice_id and public.has_org_role(i.organization_id,array['owner','admin','finance'])));
create policy invoice_items_update on public.invoice_items for update to authenticated
 using(exists(select 1 from public.invoices i where i.id = invoice_id and public.has_org_role(i.organization_id,array['owner','admin','finance'])))
 with check(exists(select 1 from public.invoices i where i.id = invoice_id and public.has_org_role(i.organization_id,array['owner','admin','finance'])));
create policy invoice_items_delete on public.invoice_items for delete to authenticated
 using(exists(select 1 from public.invoices i where i.id = invoice_id and public.has_org_role(i.organization_id,array['owner','admin','finance'])));

-- 5. Add non-duplicate covering foreign-key and query indexes matching schema.prisma & advisors.
create index if not exists contacts_owner_idx on public.contacts(owner_id);
create index if not exists deals_company_idx on public.deals(company_id);
create index if not exists deals_lead_idx on public.deals(lead_id);
create index if not exists deals_owner_idx on public.deals(owner_id);
create index if not exists deals_pipeline_idx on public.deals(pipeline_id);
create index if not exists leads_contact_idx on public.leads(contact_id);
create index if not exists tasks_org_assignee_idx on public.tasks(organization_id, assigned_to_id);
create index if not exists tasks_created_by_idx on public.tasks(created_by_id);
create index if not exists activities_actor_idx on public.activities(actor_id);
create index if not exists activities_contact_idx on public.activities(contact_id);
create index if not exists activities_deal_idx on public.activities(deal_id);
create index if not exists notes_org_contact_created_idx on public.notes(organization_id, contact_id, created_at);
create index if not exists notes_author_idx on public.notes(author_id);
create index if not exists notes_contact_idx on public.notes(contact_id);
create index if not exists workflows_org_status_idx on public.workflows(organization_id, status);
create index if not exists workflow_runs_workflow_status_created_idx on public.workflow_runs(workflow_id, status, created_at);
create index if not exists tickets_org_status_priority_idx on public.tickets(organization_id, status, priority);
create index if not exists tickets_assigned_to_idx on public.tickets(assigned_to_id);
create index if not exists products_org_name_idx on public.products(organization_id, name);
create index if not exists invoices_org_status_due_idx on public.invoices(organization_id, status, due_at);
create index if not exists invoice_items_invoice_idx on public.invoice_items(invoice_id);
create index if not exists invoice_items_product_idx on public.invoice_items(product_id);
create index if not exists audit_logs_org_entity_idx on public.audit_logs(organization_id, entity_type, entity_id);
create index if not exists audit_logs_actor_idx on public.audit_logs(actor_id);
create index if not exists notifications_org_user_read_created_idx on public.notifications(organization_id, user_id, read_at, created_at);
create index if not exists notifications_user_idx on public.notifications(user_id);
