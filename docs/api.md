# SINC CRM — API Contract

Base path: /api/v1. All business routes require a verified Supabase session and active organization membership. Organization ID is a selector only. Validate request bodies/query with shared Zod schemas.

## Resources
- /contacts, /contacts/:id, /contacts/import, /contacts/export
- /companies, /companies/:id
- /leads, /leads/:id, /leads/:id/convert, /leads/:id/assign
- /pipelines, /pipelines/:id, /pipelines/:id/stages
- /deals, /deals/:id, /deals/:id/stage
- /tasks, /tasks/:id
- /activities, /contacts/:id/notes
- /events, /campaigns, /tickets, /products, /invoices
- /workflows, /workflows/:id/validate, /activate, /pause, /runs
- /reports/:reportId, /reports/export, /ai/chat
- /integrations, /settings

Lists use page, limit (max 100), search, sort and filters. Use ISO-8601 timestamps, UUID IDs and decimal money. Audit business changes. Use idempotency for retryable writes and queues for side effects.

Success: { "success": true, "data": {}, "meta": { "page": 1, "limit": 20, "total": 0 } }
Failure: { "success": false, "error": { "code": "FORBIDDEN", "message": "You do not have access to this resource." } }

Never expose service-role credentials. Verify webhook signatures, rate-limit auth/search/export/AI, perform transactional lead conversion, and ensure all nested references belong to the same organization.
