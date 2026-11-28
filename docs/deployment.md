# SINC CRM — Deployment Guide

## SaaS
Deploy Next.js to Vercel; provision a Supabase project; apply SQL migrations; configure Auth redirects and SMTP; create private Storage buckets; deploy worker separately with least-privilege credentials; set DEPLOYMENT_MODE=saas; configure DNS/TLS, monitoring, backups and point-in-time restore.

## Private
Provision isolated application, database, storage and provider secrets per customer. Deploy same release image and migrations. Set DEPLOYMENT_MODE=private. Customer controls region, backup, retention and integration credentials.

## Secrets
Copy .env.example into deployment secret manager. Never commit real credentials. NEXT_PUBLIC variables are browser-visible; service role, DB, email, AI and payment keys remain server-side.

## Release
Review migration and backup; deploy staging; migrate; run lint/typecheck/tests/build; run auth and tenant isolation smoke tests; deploy web and worker; migrate production with rollback plan; monitor queue depth/errors/latency; verify restore in separate environment.
