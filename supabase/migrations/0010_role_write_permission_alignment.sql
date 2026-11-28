-- Align direct PostgREST UPDATE permissions with the application role matrix.
-- Sales and marketing may create leads, but only owner/admin/manager can manage
-- existing lead records. Sales may create deals, but only owner/admin/manager
-- can edit existing deals. This closes a direct-database privilege escalation.
drop policy if exists leads_update on public.leads;
create policy leads_update on public.leads for update to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager']))
 with check(public.has_org_role(organization_id,array['owner','admin','manager']));

drop policy if exists deals_update on public.deals;
create policy deals_update on public.deals for update to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager']))
 with check(public.has_org_role(organization_id,array['owner','admin','manager']));
