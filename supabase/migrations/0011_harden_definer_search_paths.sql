-- Harden every SECURITY DEFINER helper with an explicit trusted search path.
-- Public objects and pg_temp must never take precedence over system catalogs.
alter function public.is_org_member(uuid) set search_path = pg_catalog, public, auth;
alter function public.has_org_role(uuid, text[]) set search_path = pg_catalog, public, auth;
alter function public.handle_auth_user_created() set search_path = pg_catalog, public, auth;
alter function public.create_workspace(text, text, text, text) set search_path = pg_catalog, public, auth;
alter function public.assert_contact_company_tenant() set search_path = pg_catalog, public, auth;
alter function public.assert_lead_contact_tenant() set search_path = pg_catalog, public, auth;
alter function public.assert_deal_tenant() set search_path = pg_catalog, public, auth;
alter function public.assert_assigned_users_are_members() set search_path = pg_catalog, public, auth;
alter function public.assert_activity_tenant_refs() set search_path = pg_catalog, public, auth;
alter function public.assert_note_contact_tenant() set search_path = pg_catalog, public, auth;
alter function public.assert_ticket_assignee_tenant() set search_path = pg_catalog, public, auth;
alter function public.assert_invoice_item_product_tenant() set search_path = pg_catalog, public, auth;

-- Auth profile synchronization is trigger-only, not an RPC endpoint.
revoke all on function public.handle_auth_user_created() from public, anon, authenticated;
