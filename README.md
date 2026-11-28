# SINC CRM

A multi-tenant customer relationship platform for SaaS and isolated private deployments.

## Current implementation status

Implemented and covered by GitHub CI:
- Supabase authentication, password recovery, secure callback and workspace onboarding
- Tenant-scoped contacts, companies, leads and deals
- Task creation, assignment defaults, due dates, priorities and status updates
- Activity timeline for notes, calls, meetings, email, SMS and WhatsApp
- Secure active-workspace switching with membership-verified HttpOnly cookies
- Role-based API authorization and matching Supabase row-level security policies
- Workspace-aware dashboard summary and live metric aggregation (migration 0008)

Still required before production:
- Provision a dedicated Supabase project and apply migrations 0001–0009
- Run live RLS/tenant-isolation tests against the actual Supabase project
- Connect and verify the Vercel project, environment variables and production build logs
- Finish team invitations, billing, workflow execution, calendar, integrations and export/reporting workflows
- Complete backup/restore, monitoring and independent security review

Passing GitHub CI is necessary but does not prove that a live Supabase deployment or all production security controls are correct.

## Requirements
- Node.js 24.22+
- pnpm 9+
- Supabase project (PostgreSQL + Auth)

## Local setup
1. Copy `.env.example` to `.env.local`.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from your dedicated Supabase project.
3. Apply SQL migrations in `packages/database/supabase/migrations` in numeric order (0001–0009).
4. Run `pnpm install`.
5. Run `pnpm dev`.

## Checks
- `pnpm db:generate`
- `pnpm db:validate`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`

Never commit `.env.local`, database credentials or Supabase service-role keys. The service-role key bypasses RLS and must remain server-side. Review the security and deployment guides before exposing public registration or a production URL.
