# SINC CRM — Deployment Guide

## SaaS
Deploy Next.js to Vercel; provision a Supabase project; apply SQL migrations; configure Auth redirects and SMTP; create private Storage buckets; deploy worker separately with least-privilege credentials; set `DEPLOYMENT_MODE=saas`; configure DNS/TLS, monitoring, backups, and point-in-time restore.

## Private
Provision isolated application, database, storage, and provider secrets per customer. Deploy same release image and migrations. Set `DEPLOYMENT_MODE=private`. Customer controls region, backup, retention, and integration credentials.

## Secrets
Copy `.env.example` into deployment secret manager (`apps/web/.env.local` and `packages/database/.env` locally; Vercel Environment Variables in cloud). Never commit real credentials. `NEXT_PUBLIC` variables are browser-visible; service role, DB, email, AI, and payment keys remain server-side.

On IPv4-only environments (local Windows networks, standard CI runners, and serverless runtimes), Supabase direct hosts (`db.<ref>.supabase.co:5432`) are IPv6-only unless the IPv4 add-on is enabled. Use the Supabase **Transaction Pooler** (`pooler.supabase.com:6543?pgbouncer=true`) for `DATABASE_URL` and the **Session Pooler** (`pooler.supabase.com:5432`) for `DIRECT_URL` (Prisma schema/migrations).

## Release
1. Review migration SQL (`0001`–`0013`) and verify database backups before schema changes.
2. Deploy to Preview / Staging first.
3. Apply pending migrations to target Supabase project (`oubewpboiiyzmzekxosb`).
4. Run `pnpm install --frozen-lockfile`, `pnpm db:generate`, `pnpm db:validate`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`.
5. Run auth, workspace onboarding, and two-tenant isolation smoke tests.
6. Deploy web (`apps/web` on Vercel) and worker (`apps/worker` on dedicated Node runtime) with least-privilege credentials.
7. Enable Supabase database SSL enforcement and custom Auth SMTP before opening production signups.

## Backup, Recovery & Monitoring Runbook
- **Database backups**: Verify Supabase automated daily backups (and Point-in-Time Recovery if on Pro plan) on project `oubewpboiiyzmzekxosb`. Before applying destructive or structural migrations, take an on-demand backup/schema dump via `supabase db dump`.
- **Restore drill**: Periodically restore the latest backup into an isolated staging/branch Supabase project and run `prisma validate` + smoke queries against `organizations`, `users`, `contacts`, and `deals`.
- **Error monitoring & alerting**: Integrate structured application error monitoring (e.g., Sentry DSN server/client) and Vercel Runtime Logs + Supabase Postgres/Auth logs prior to production traffic. Alert on HTTP 5xx spikes, Auth callback errors, and worker poll failures.

## Rollback Procedure
1. **Application rollback (Vercel)**: Immediately promote the previous verified Vercel deployment (Deployments -> previous healthy release -> **Promote to Production**), or revert the offending merge commit on `main` and allow CI/Vercel to redeploy.
2. **Database schema changes**: Do not drop tables or columns blindly in production if data has already been written. Prefer forward-fix corrective migrations; if a release migration breaks core queries before production traffic settles, restore from the pre-migration Supabase snapshot / Point-in-Time Recovery (PITR) into a recovery branch or project, verify row counts, and re-point traffic or replay delta writes.
3. **Configuration & Auth redirects**: If a deployment fails due to Auth callback or environment changes, revert the changed Vercel environment variables (Preview/Production scoped separately) and Supabase Auth **Site URL** / **Additional Redirect URLs**, then trigger a redeploy.

## Current repository deployment notes
- The web application lives in `apps/web` inside a pnpm workspace (`pnpm@9.15.4`, Node.js `24.x`). Because `@sinc/web` imports `@sinc/permissions`, `@sinc/types`, and `@sinc/validation` via `workspace:*`, keep **Include files outside the root directory** enabled when setting Vercel **Root Directory** to `apps/web` so `packages/*` and root `pnpm-lock.yaml` resolve during install and build.
- Vercel project `sinc-crm` is **not yet created/linked** under the authenticated Vercel scope (`sivakumarelango10-6288s-projects`), although the Vercel Marketplace Supabase integration `supabase-sinc-crm` exists (`projects=0`).
- **Environment variable scope**: `apps/web` runtime currently reads `NEXT_PUBLIC_SUPABASE_URL` (or `SUPABASE_URL`), `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_PUBLISHABLE_KEY`), and `DEPLOYMENT_MODE` (`saas` or `private`). `@sinc/database` (`prisma/schema.prisma`) and `apps/worker` (`WORKER_POLL_MS` + `@prisma/client`) require `DATABASE_URL` and `DIRECT_URL`. `NEXT_PUBLIC_APP_URL` and `SUPABASE_SERVICE_ROLE_KEY` are documented in `.env.example` for future use and remain unused by current `apps/web` runtime code. Keep Preview (staging) and Production Supabase credentials strictly separated.
- Configure Supabase Auth **Site URL** and **Additional Redirect URLs** (`https://<production-domain>/auth/callback`, `https://*-<team>.vercel.app/auth/callback`, `http://localhost:3000/auth/callback`).
