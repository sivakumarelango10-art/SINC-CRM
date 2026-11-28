# SINC CRM — Product Specification

## Product
Universal customer relationship management platform for startups, SMEs, agencies, service businesses and larger organizations. One codebase supports shared cloud SaaS and isolated private deployments.

## Personas
Platform operator; organization owner/admin; sales manager; sales representative; marketing manager; support agent; finance manager; executive/viewer.

## Functional domains
1. Identity/workspaces: sign-up, sign-in, verification, recovery, workspace creation, invitations, organization switcher, profile, locale, currency and timezone.
2. Access: role-based permissions, team scope, record ownership, audit trails.
3. CRM: contacts, companies, leads, source attribution, tags, custom fields, duplicates, CSV import/export, notes and attachments.
4. Sales: multiple pipelines, stages, deal value, probability, expected close, forecast, win/loss reasons and lead conversion.
5. Productivity: tasks, calls, emails, meetings, reminders, calendar and customer timeline.
6. Support: tickets, assignment, priority, internal notes, response/resolution analytics.
7. Marketing: segments, campaigns, forms, opt-in/consent, suppression lists and attribution.
8. Commerce: products, quotes, invoices, tax, payment reconciliation and PDF exports.
9. Automation: typed triggers, conditions, allow-listed actions, delays, retries, idempotency and execution history.
10. Analytics: KPI cards, funnel, revenue, lead source, team performance, retention, saved reports and export.
11. AI: permission-aware retrieval, provider abstraction, usage quotas, retention controls and user-confirmed write actions.
12. Platform: tenant lifecycle, plan entitlements, usage metering, private deployment and health monitoring.

## Product principles
- Tenant isolation is a security invariant, not a UI option.
- Customer context is available as a chronological timeline.
- Integrations are opt-in and disabled until credentials and consent exist.
- Provider failures cannot corrupt core CRM state.
- Privileged operations are auditable.
- SaaS and private deployments share domain logic and schema.

## Non-functional requirements
Responsive from 360px mobile to desktop; WCAG 2.2 AA target; server-side authorization; RLS; encrypted secrets; bounded pagination; indexed filters; async queue for long work; structured logs; monitoring; backup/restore; data export, retention and deletion controls.

## Launch criteria
Provider credentials, security review, migrations, RLS tests, integration tests, deployment configuration, privacy/legal review and restore drill must pass before production launch.
