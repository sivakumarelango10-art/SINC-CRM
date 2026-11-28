# SINC CRM — Technical Architecture

## Architecture
Use a modular monolith plus independently deployable worker. Avoid premature microservices. Split services only when traffic, operational constraints or team boundaries justify it.

## Runtime
- Next.js App Router web application.
- Supabase Auth for identity and sessions.
- PostgreSQL for data, constraints, indexes and RLS.
- Prisma for typed persistence in trusted server-side code.
- Supabase Storage with private buckets and signed URLs.
- Worker for workflows, email, imports, exports and webhooks.
- Provider adapters for payments, email, calendar, messaging and AI.
- Sentry/structured logs for observability.

## SaaS mode
One application deployment and database serve multiple organizations. Every tenant-owned row carries organization_id. Membership is verified server-side and RLS enforces isolation. A client-provided organization ID is a selector, never proof of access.

## Private mode
Deploy the same application and schema into a dedicated customer environment with its own database, storage and secrets. Set DEPLOYMENT_MODE=private. Authentication and authorization remain enabled.

## Request flow
1. Verify Supabase session.
2. Resolve active membership for selected organization.
3. Check role/action and record scope.
4. Perform organization-scoped query; RLS is second barrier.
5. Persist audit/activity events with business mutations where practical.
6. Queue slow side effects with idempotency keys.
7. Return normalized result and refresh tenant-aware views.

## Boundaries
Identity, CRM, sales, productivity, communication, marketing, support, commerce, automation, analytics, AI and platform administration are independent modules sharing typed contracts.

## API and caching
REST /api/v1; Zod boundary validation; ISO timestamps; UUIDs; paginated lists; stable error codes; request correlation IDs; rate limits. Tenant must be included in cache keys. Organization switch invalidates old tenant cache.

## Integrations
Use provider adapters. Store encrypted credentials and granted scopes. Verify webhook signatures and replay windows. Unconfigured providers return explicit unavailable states, never simulated success.
