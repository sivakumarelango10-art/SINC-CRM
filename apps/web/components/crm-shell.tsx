"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { hasPermission, type Permission, type Role } from "@sinc/permissions";
import { WorkspaceSwitcher } from "@/components/workspace/workspace-switcher";
import { API_ROUTES } from "@/lib/constants/api-routes";
import { apiClient } from "@/services/api-client";
import {
  Activity,
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  Building2,
  Command,
  Contact,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Search,
  Sparkles,
  Target,
} from "lucide-react";

export type NavSection =
  | "Overview"
  | "Contacts"
  | "Companies"
  | "Leads"
  | "Deals"
  | "Tasks"
  | "Activities";

const navItems: {
  label: NavSection;
  href: string;
  icon: typeof LayoutDashboard;
  permission?: Permission;
}[] = [
  { label: "Overview", href: "/app/dashboard", icon: LayoutDashboard },
  { label: "Contacts", href: "/app/contacts", icon: Contact, permission: "contacts.view" },
  { label: "Companies", href: "/app/companies", icon: Building2, permission: "companies.view" },
  { label: "Leads", href: "/app/leads", icon: Target, permission: "leads.view" },
  { label: "Deals", href: "/app/deals", icon: BriefcaseBusiness, permission: "deals.view" },
  { label: "Tasks", href: "/app/tasks", icon: ListTodo, permission: "tasks.view" },
  { label: "Activities", href: "/app/activities", icon: Activity, permission: "activities.view" },
];

export function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U"
  );
}

export function CrmShell({
  activeSection,
  workspaceName,
  userName,
  role,
  children,
}: {
  activeSection: NavSection;
  workspaceName: string;
  userName: string;
  role: string;
  children: ReactNode;
}) {
  const [signingOut, setSigningOut] = useState(false);

  const visibleNav = navItems.filter(
    (item) => !item.permission || hasPermission(role as Role, item.permission)
  );

  async function signOut() {
    setSigningOut(true);
    try {
      await apiClient.post(API_ROUTES.auth.logout);
    } finally {
      window.location.replace("/login");
    }
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href="/app/dashboard" className="brand">
          <div className="brand-mark">
            <Command size={19} />
          </div>
          <span>
            SINC<span className="brand-light"> CRM</span>
          </span>
        </Link>
        <WorkspaceSwitcher currentName={workspaceName} />
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Primary CRM navigation">
          {visibleNav.map(({ label, href, icon: Icon }) => (
            <Link
              key={label}
              className={label === activeSection ? "nav-item active" : "nav-item"}
              href={href}
              aria-current={label === activeSection ? "page" : undefined}
            >
              <Icon size={17} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="upgrade">
            <div className="upgrade-icon">
              <Sparkles size={16} />
            </div>
            <b>Unlock more with Pro</b>
            <p>Get advanced insights and unlimited workflows.</p>
            <button type="button" disabled title="Plan management is coming soon">
              Explore plans <ArrowUpRight size={13} />
            </button>
          </div>
          <div className="profile">
            <span className="avatar avatar-blue">{getInitials(userName)}</span>
            <span>
              <b>{userName}</b>
              <small>{role ? role.charAt(0).toUpperCase() + role.slice(1) : "Workspace member"}</small>
            </span>
            <button
              type="button"
              className="signout-button"
              onClick={() => void signOut()}
              disabled={signingOut}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={13} />
              <span>{signingOut ? "Signing out…" : "Sign out"}</span>
            </button>
          </div>
        </div>
      </aside>
      <div className="main-panel">
        <header className="topbar">
          <div className="breadcrumbs">
            {workspaceName} <span>/</span> <b>{activeSection}</b>
          </div>
          <div className="top-actions">
            <button type="button" className="search" disabled title="Global search is coming soon">
              <Search size={15} />
              <span>Search anything...</span>
              <kbd>⌘ K</kbd>
            </button>
            <button
              type="button"
              className="icon-button"
              disabled
              title="Notifications are coming soon"
              aria-label="Notifications coming soon"
            >
              <Bell size={17} />
              <i />
            </button>
            <span className="avatar avatar-blue">{getInitials(userName)}</span>
          </div>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
