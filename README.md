# SINC CRM

A multi-tenant customer relationship platform for SaaS and isolated private deployments.

## Current status
This is an implementation foundation, not yet a production-ready CRM. The overview is a design preview with sample metrics. Operational CRM modules, live dashboard data, billing and workflow execution still require implementation and verification.

## Requirements
- Node.js 24.22+
- pnpm 9+
- Supabase project (PostgreSQL + Auth)

## Local setup
1. Copy .env.example to .env.local.
2. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY from your Supabase project.
3. Apply SQL migrations in packages/database/supabase/migrations in numeric order.
4. Run pnpm install.
5. Run pnpm dev.

## Checks
pnpm build, pnpm lint, pnpm typecheck, pnpm test, pnpm db:validate.

Never commit .env.local, database credentials or Supabase service-role keys. The service-role key bypasses RLS and must remain server-side. Do not enable public registration until transactional workspace onboarding and RLS policy tests have been reviewed. See docs/security.md and docs/deployment.md.
