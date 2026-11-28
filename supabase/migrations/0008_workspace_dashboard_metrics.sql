-- Workspace-scoped dashboard aggregates. SECURITY INVOKER preserves table RLS.
create or replace function public.get_dashboard_metrics(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = pg_catalog, public
as $$
begin
  if not public.is_org_member(p_organization_id) then
    raise exception 'Workspace membership required' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'contacts', (select count(*) from public.contacts where organization_id = p_organization_id and status = 'ACTIVE'),
    'companies', (select count(*) from public.companies where organization_id = p_organization_id and status = 'ACTIVE'),
    'leads', (select count(*) from public.leads where organization_id = p_organization_id),
    'qualified_leads', (select count(*) from public.leads where organization_id = p_organization_id and status = 'QUALIFIED'),
    'open_deals', (select count(*) from public.deals where organization_id = p_organization_id and status = 'OPEN'),
    'open_deal_value', coalesce((select sum(value) from public.deals where organization_id = p_organization_id and status = 'OPEN'), 0),
    'won_revenue', coalesce((select sum(value) from public.deals where organization_id = p_organization_id and status = 'WON'), 0),
    'open_tasks', (select count(*) from public.tasks where organization_id = p_organization_id and status in ('TODO','IN_PROGRESS')),
    'activities', (select count(*) from public.activities where organization_id = p_organization_id)
  );
end;
$$;

revoke all on function public.get_dashboard_metrics(uuid) from public;
revoke all on function public.get_dashboard_metrics(uuid) from anon;
grant execute on function public.get_dashboard_metrics(uuid) to authenticated;
