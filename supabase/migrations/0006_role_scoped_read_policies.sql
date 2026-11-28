-- Enforce the application permission matrix at the database boundary.
-- A workspace membership alone must not grant read access to every CRM module.
-- These policies intentionally mirror packages/permissions/src/index.ts.

drop policy if exists companies_read on public.companies;
create policy companies_read on public.companies for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager','sales','finance','viewer']));

drop policy if exists contacts_read on public.contacts;
create policy contacts_read on public.contacts for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager','sales','support','finance','viewer']));

drop policy if exists leads_read on public.leads;
create policy leads_read on public.leads for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager','sales','marketing','viewer']));

drop policy if exists deals_read on public.deals;
create policy deals_read on public.deals for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager','sales','finance','viewer']));

drop policy if exists tasks_read on public.tasks;
create policy tasks_read on public.tasks for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager','sales','support','viewer']));

drop policy if exists activities_read on public.activities;
create policy activities_read on public.activities for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager','sales','support','finance','viewer']));

drop policy if exists notes_read on public.notes;
create policy notes_read on public.notes for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager','sales','support','finance','viewer']));

drop policy if exists teams_read on public.teams;
create policy teams_read on public.teams for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager']));

drop policy if exists pipelines_read on public.pipelines;
create policy pipelines_read on public.pipelines for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager','sales','finance','viewer']));

drop policy if exists pipeline_stages_read on public.pipeline_stages;
create policy pipeline_stages_read on public.pipeline_stages for select to authenticated
 using(exists(select 1 from public.pipelines p where p.id=pipeline_id
   and public.has_org_role(p.organization_id,array['owner','admin','manager','sales','finance','viewer'])));

drop policy if exists tags_read on public.tags;
create policy tags_read on public.tags for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager','sales','marketing','support','finance','viewer']));

drop policy if exists custom_fields_read on public.custom_fields;
create policy custom_fields_read on public.custom_fields for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager','sales','marketing','support','finance','viewer']));

drop policy if exists workflows_read on public.workflows;
create policy workflows_read on public.workflows for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin']));

drop policy if exists tickets_read on public.tickets;
create policy tickets_read on public.tickets for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager','support']));
