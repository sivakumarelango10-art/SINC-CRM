# SINC CRM

A multi-tenant customer relationship platform for SaaS and isolated private deployments.

## Current implementation status

Implemented and covered by automated unit/route tests and GitHub CI:
- Supabase authentication, password recovery, hardened auth callback redirect validation, session sign-out, and workspace onboarding
- Shared SINC CRM global shell, responsive sidebar/topbar, and role-filtered navigation across all CRM views
- Tenant-scoped contacts (with multi-field search and company relationship linking), companies, leads, and deals (inheriting workspace currency)
- Task creation, assignment defaults, due dates, priorities, and status updates
- Activity timeline for notes, calls, meetings, email, SMS, and WhatsApp with contact/deal links
- Secure active-workspace switching with membership-verified HttpOnly cookies and full tenant-state refresh
- Role-based API authorization and matching Supabase row-level security policies (migrations `0001–0012` applied on project `oubewpboiiyzmzekxosb`; `0013` prepared for review)
- Workspace-aware dashboard summary and live metric aggregation (`get_dashboard_metrics`)

Still required before production:
- Review and apply pending migration `0013_rls_alignment_activity_guard_and_indexes.sql`
- Provision and link the Vercel project (`sinc-crm`, Root Directory `apps/web`) and populate required secrets (`DATABASE_URL`, `DIRECT_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`)
- Configure Supabase Auth Site URL, Redirect URLs, SMTP provider, and SSL enforcement
- Run live authenticated two-tenant E2E & RLS penetration tests against the live Supabase project
- Finish team invitations, record update/archive/delete APIs, lead conversion, billing, workflow execution, calendar, integrations, and export/reporting workflows
- Complete backup/restore verification and error monitoring integration

Passing GitHub CI is necessary but does not prove that a live Supabase deployment or all production security controls are correct.

## Requirements
- Node.js 24.14+
- pnpm 9.15.4
- Supabase project (PostgreSQL + Auth)

## Local setup
1. Copy `.env.example` to `apps/web/.env.local` (and `packages/database/.env` for Prisma schema validation/CLI).
2. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`, `DATABASE_URL`, and `DIRECT_URL`.
3. Apply SQL migrations in `packages/database/supabase/migrations` in numeric order (`0001`–`0013`).
4. Run `pnpm install --frozen-lockfile`.
5. Run `pnpm dev`.

## Checks
- `pnpm db:generate`
- `pnpm db:validate`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`

Never commit `.env`, `.env.local`, database credentials, or Supabase service-role keys. The service-role key bypasses RLS and must remain server-side. Review the security and deployment guides before exposing public registration or a production URL.
