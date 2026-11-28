# SINC CRM — Database Design

## Tenancy
Shared-schema multi-tenancy for SaaS. Tenant-owned rows include organization_id and reference organizations. organization_members maps authenticated users to active workspaces. Private installs deploy the same schema to a dedicated database.

## Entity catalogue
Identity: users, organizations, organization_members, teams.
CRM: companies, contacts, leads, tags, custom_fields.
Sales: pipelines, pipeline_stages, deals.
Productivity: tasks, activities, notes, notifications.
Automation: workflows, workflow_runs.
Support: tickets.
Commerce: products, invoices, invoice_items.
Governance: audit_logs.

## Constraints
Unique organization slug and membership; scoped unique identifiers; pipeline stage order/name unique per pipeline; lead score 0-100; monetary values use NUMERIC/Prisma Decimal; timestamps are timezone-aware; delete behavior is explicit.

## RLS
Core migration enables RLS on tenant-owned tables. public.is_org_member(uuid) resolves auth.uid() via users and active organization_members. Nested tables derive tenant access through their parent row.

## Mandatory hardening before production
- Replace broad organization INSERT policy with a reviewed transactional onboarding RPC/Edge Function.
- Test anonymous denial and same-tenant/cross-tenant read/write for every table.
- Add same-tenant relationship constraints (contact.company, deal.stage/pipeline, invoice item/product).
- Define retention/partitioning for high-volume audit/activity records.
