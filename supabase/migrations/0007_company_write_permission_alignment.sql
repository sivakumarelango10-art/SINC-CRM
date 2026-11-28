-- Align direct database writes with the application permission matrix.
-- Sales can view companies but cannot create or edit company records.

drop policy if exists companies_write on public.companies;
create policy companies_write on public.companies for insert to authenticated
 with check(public.has_org_role(organization_id,array['owner','admin','manager']));

drop policy if exists companies_update on public.companies;
create policy companies_update on public.companies for update to authenticated
 using(public.has_org_role(organization_id,array['owner','admin','manager']))
 with check(public.has_org_role(organization_id,array['owner','admin','manager']));
