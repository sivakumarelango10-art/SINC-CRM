# SINC CRM — UI Page Specifications

## Global shell
Sidebar: overview, contacts, companies, leads, deals, tasks, calendar, activities, automation, invoices, support, settings. Topbar: breadcrumb, global search, keyboard shortcut, notifications, user menu and workspace switcher. Responsive icon rail/drawer for small screens.

## Visual system
Premium SaaS: white surfaces, midnight typography/sidebar, indigo primary actions, slate canvas, restrained shadows, 12–16px radius, DM Sans/Manrope. Keyboard accessibility and visible focus. Responsive 360px+.

## Route catalogue
- /login, /register, /forgot-password
- /onboarding
- /app/dashboard: tenant-scoped KPI cards, revenue chart, lead sources, recent deals/activity
- /app/contacts and /app/contacts/[id]: list, search, filters, profile, timeline, notes, tasks
- /app/companies and /app/companies/[id]: organization profile, contacts and deals
- /app/leads: list/board, create, assign, qualify and convert
- /app/deals: pipeline selector, Kanban, deal detail, win/loss
- /app/tasks: list/board, priorities, due dates, assignees
- /app/calendar: month/week/day and meeting scheduling
- /app/activities: unified timeline
- /app/marketing: audiences, campaigns and forms
- /app/support: ticket queues and details
- /app/products and /app/invoices: catalogue, invoice register and detail
- /app/automation: workflow catalogue and visual builder
- /app/reports: saved reports, charts and exports
- /app/ai-assistant: chat with permission-aware record citations
- /app/integrations: connection status, connect/revoke/test
- /app/settings: workspace, members, roles, billing, security and profile

## State and interaction standards
Every page has loading, empty, error, denied and populated states. Lists have search, filters, sorting, pagination, column preferences and bulk actions as appropriate. Destructive actions require confirmation. Forms preserve input after server errors. Status uses text/icons as well as color. All production metrics must be live tenant-scoped data; demo values must be labelled.
