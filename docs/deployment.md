# SINC CRM — Deployment Guide

## SaaS
Deploy Next.js to Vercel; provision a Supabase project; apply SQL migrations; configure Auth redirects and SMTP; create private Storage buckets; deploy worker separately with least-privilege credentials; set DEPLOYMENT_MODE=saas; configure DNS/TLS, monitoring, backups and point-in-time restore.

## Private
Provision isolated application, database, storage and provider secrets per customer. Deploy same release image and migrations. Set DEPLOYMENT_MODE=private. Customer controls region, backup, retention and integration credentials.

## Secrets
Copy .env.example into deployment secret manager. Never commit real credentials. NEXT_PUBLIC variables are browser-visible; service role, DB, email, AI and payment keys remain server-side.

## Release
Review migration and backup; deploy staging; migrate; run lint/typecheck/tests/build; run auth and tenant isolation smoke tests; deploy web and worker; migrate production with rollback plan; monitor queue depth/errors/latency; verify restore in separate environment.

## Current repository deployment notes

- The web application lives in `apps/web` inside a pnpm workspace. Confirm the Vercel project's Root Directory, install command and build command against the connected Vercel project before changing production settings; do not assume the default repository root is correct.
- Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`, `DATABASE_URL` and `DIRECT_URL` in the appropriate Vercel environments. Never expose `SUPABASE_SERVICE_ROLE_KEY` to browser code.
- Apply Supabase migrations `0001` through `0009` in order before testing the live dashboard or CRM APIs.
- A GitHub Actions build passing does not confirm a Vercel deployment. Verify Preview and Production deployment logs, Auth redirect URLs, environment variables and the live health/auth flows separately.

A dedicated SINC CRM Supabase project and a verified Vercel deployment are not yet provisioned in this repository's release process.
