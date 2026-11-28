# SINC CRM — Security Requirements

- Supabase session verification on server routes.
- Organization membership and permission checks on every business operation.
- RLS on all tenant tables; automated policy matrix tests.
- No service-role credentials in client bundles.
- Secrets encrypted and never written to logs.
- Validate request bodies, query parameters, and upload metadata.
- Private storage buckets with short-lived signed URLs.
- Webhook signatures, replay protection, and idempotency.
- Rate limits for auth, invitations, search, export, and AI.
- Audit role changes, exports, billing, deletion, and privileged support access.
- Secure headers, CSRF-aware sessions, output encoding, and dependency scanning.
- Encrypted backups and tested restore.

## Tenant invariants
Derive identity from `auth.uid()`/verified session; resolve active membership; scope every query; validate same-tenant references; include tenant in cache keys and background jobs; apply same permission rules to AI retrieval.

## Production blockers
- Finish live two-organization/eight-role RLS and tenant-isolation integration tests against Supabase project `oubewpboiiyzmzekxosb`.
- Apply migration `0013` (aligns `contacts_read` for `marketing`, blocks activity `actor_id` spoofing, optimizes RLS initplan/policies, and indexes foreign keys).
- Enable PostgreSQL SSL enforcement (`ssl-enforcement`), custom SMTP, and Auth redirect URL allow-list before opening production signup.
- Define retention/export/deletion, configure error monitoring, and conduct an independent penetration test.

## Implemented controls

- Migrations `0002–0005` harden workspace bootstrap, membership writes, tenant references, assignment membership, and profile updates.
- Migration `0006` scopes module reads to the application role matrix.
- Migration `0007` aligns company write RLS with the `companies.manage` permission.
- Migration `0008` exposes dashboard aggregates through a `SECURITY INVOKER` function, preserving RLS and checking workspace membership.
- Migration `0009` prevents authenticated clients from creating `SYSTEM` activity events.
- Migration `0010` aligns direct PostgREST lead/deal UPDATE policies with the application role matrix: only owner/admin/manager may edit existing lead or deal records.
- Migration `0011` pins every `SECURITY DEFINER` helper to `pg_catalog, public, auth` and revokes direct execution of the auth-profile trigger function.
- Migration `0012` revokes `PUBLIC` and `anon` execute privileges on `is_org_member` and `has_org_role`.
- Migration `0013` (prepared locally, pending approval) adds `marketing` to `contacts_read`, enforces `actor_id = auth.uid()` profile on authenticated activity writes using the verified `(auth.jwt() ->> 'role')` claim inside `SECURITY DEFINER`, wraps `auth.uid()` in `(select auth.uid())` for RLS performance, splits `FOR ALL` manage policies to eliminate redundant SELECT evaluations, and adds covering FK indexes.
- API handlers derive the organization from the verified session context, validate malformed `sinc_org_id` cookies safely, and validate request bodies and pagination.
- `/auth/callback` strictly enforces relative same-origin redirect targets (blocking external, protocol-relative `//`, and `/\` paths) and binds session cookies directly to the redirect response.
- Active workspace selection is stored in an `HttpOnly`, `SameSite=Lax` cookie; every switch is checked against active membership, and the UI performs a full navigation reload to invalidate prior-tenant state.

## Verification still required

Current Vitest tests cover permission boundaries, input validation, callback redirect validation, workspace cookie validation, and mocked API route authorization/tenant scoping. They do not replace live Supabase integration tests against `oubewpboiiyzmzekxosb` across all eight roles and at least two organizations, direct PostgREST access checks with real JWTs, or backup/restore verification.
