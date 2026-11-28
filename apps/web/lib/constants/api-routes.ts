export const API_ROUTES = {
  health: "/api/health",
  auth: {
    logout: "/api/auth/logout",
  },
  workspaces: {
    list: "/api/workspaces",
    active: "/api/workspaces/active",
  },
  contacts: {
    list: "/api/contacts",
    create: "/api/contacts",
  },
  companies: {
    list: "/api/companies",
    create: "/api/companies",
  },
  leads: {
    list: "/api/leads",
    create: "/api/leads",
  },
  deals: {
    list: "/api/deals",
    create: "/api/deals",
    options: "/api/deals/options",
  },
  tasks: {
    list: "/api/tasks",
    create: "/api/tasks",
    update: "/api/tasks",
  },
  activities: {
    list: "/api/activities",
    create: "/api/activities",
    options: "/api/activities/options",
  },
  dashboard: {
    summary: "/api/dashboard/summary",
  },
} as const;
