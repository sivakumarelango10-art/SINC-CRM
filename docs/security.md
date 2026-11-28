# SINC CRM — Security Requirements

- Supabase session verification on server routes.
- Organization membership and permission checks on every business operation.
- RLS on all tenant tables; automated policy matrix tests.
- No service-role credentials in client bundles.
- Secrets encrypted and never written to logs.
- Validate request bodies, query parameters and upload metadata.
- Private storage buckets with short-lived signed URLs.
- Webhook signatures, replay protection and idempotency.
- Rate limits for auth, invitations, search, export and AI.
- Audit role changes, exports, billing, deletion and privileged support access.
- Secure headers, CSRF-aware sessions, output encoding and dependency scanning.
- Encrypted backups and tested restore.

## Tenant invariants
Derive identity from auth.uid()/verified session; resolve active membership; scope every query; validate same-tenant references; include tenant in cache keys and background jobs; apply same permission rules to AI retrieval.

## Production blockers
Tighten organization insert through transactional onboarding RPC; add relationship tenant constraints; finish RLS tests for every action; define retention/export/deletion; conduct an independent penetration test.

## Implemented controls

- Migrations 0002–0005 harden workspace bootstrap, membership writes, tenant references, assignment membership and profile updates.
- Migration 0006 scopes module reads to the application role matrix.
- Migration 0007 aligns company write RLS with the `companies.manage` permission.
- Migration 0008 exposes dashboard aggregates through a `SECURITY INVOKER` function, preserving RLS and checking workspace membership.
- Migration 0009 prevents authenticated clients from creating `SYSTEM` activity events.
- API handlers derive the organization from the verified session context and validate request bodies and pagination.

## Verification still required

The current unit tests cover permission and input-validation boundaries, but they are not a substitute for live Supabase integration tests. After provisioning the dedicated project, test every table/action against at least two organizations and all eight roles, including cross-tenant foreign-key attempts, direct PostgREST access, profile updates, and system-event spoofing. Run Supabase security advisors and verify backup/restore before production.

- Active workspace selection is stored in an HttpOnly, SameSite=Lax cookie; every switch is checked against the authenticated user's active membership before the cookie is changed. Workspace context revalidates the selected membership on every request and falls back to the first active membership if the cookie is stale.

- Migration 0010 aligns direct PostgREST lead/deal UPDATE policies with the application role matrix: only owner/admin/manager may edit existing lead or deal records. Sales and marketing retain their create permissions but cannot bypass the application layer by writing directly through Supabase.

- Migration 0011 pins every `SECURITY DEFINER` helper to `pg_catalog, public, auth` and revokes direct execution of the auth-profile trigger function. This reduces search-path substitution risk for privileged database code.
