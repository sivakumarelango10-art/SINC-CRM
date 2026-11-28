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
