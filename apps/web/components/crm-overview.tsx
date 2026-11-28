"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CrmShell, getInitials } from "@/components/crm-shell";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  MoreHorizontal,
  Plus,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";

type Deal = {
  id: string;
  title: string;
  value: number | string;
  currency: string;
  status: string;
  created_at: string;
  pipeline: { name: string } | null;
  stage: { name: string } | null;
  company: { name: string } | null;
};

type ActivityRow = {
  id: string;
  type: string;
  subject: string;
  body: string | null;
  occurred_at: string;
  contact: { first_name: string; last_name: string | null } | null;
  deal: { title: string } | null;
};

type DashboardSummary = {
  workspaceName: string;
  userName: string;
  role: string;
  currency: string;
  metrics: Record<string, number | string>;
  recentDeals: Deal[];
  recentActivities: ActivityRow[];
  leadSources: { name: string; count: number; percent: number }[];
};

function amount(value: unknown) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function formatMoney(value: unknown, currency: string) {
  const n = amount(value);
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return `${currency || "INR"} ${n.toLocaleString("en-IN")}`;
  }
}

export function CRMOverview({
  initialWorkspaceName = "Workspace",
  initialUserName = "User",
  initialRole = "",
  initialCurrency = "INR",
}: {
  initialWorkspaceName?: string;
  initialUserName?: string;
  initialRole?: string;
  initialCurrency?: string;
}) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch("/api/dashboard/summary", { cache: "no-store" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Dashboard data is unavailable");
        if (active) setSummary(json.data as DashboardSummary);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Dashboard data is unavailable");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const name = summary?.userName ?? initialUserName;
  const workspace = summary?.workspaceName ?? initialWorkspaceName;
  const role = summary?.role ?? initialRole;
  const currency = summary?.currency ?? initialCurrency;
  const m = summary?.metrics ?? {};

  const cards = [
    {
      label: "Total contacts",
      value: loading ? "—" : amount(m.contacts).toLocaleString("en-IN"),
      note: "Active contacts",
      icon: Users,
      tone: "violet",
    },
    {
      label: "Qualified leads",
      value: loading ? "—" : amount(m.qualified_leads).toLocaleString("en-IN"),
      note: `${amount(m.leads).toLocaleString("en-IN")} total leads`,
      icon: Target,
      tone: "blue",
    },
    {
      label: "Open opportunities",
      value: loading ? "—" : amount(m.open_deals).toLocaleString("en-IN"),
      note: `${formatMoney(m.open_deal_value, currency)} pipeline value`,
      icon: BriefcaseBusiness,
      tone: "green",
    },
    {
      label: "Won revenue",
      value: loading ? "—" : formatMoney(m.won_revenue, currency),
      note: "Won deals to date",
      icon: TrendingUp,
      tone: "amber",
    },
  ];

  return (
    <CrmShell activeSection="Overview" workspaceName={workspace} userName={name} role={role}>
      <div className="content">
        <div className="welcome-row">
          <div>
            <div className="eyebrow">YOUR BUSINESS AT A GLANCE</div>
            <h1>
              Welcome back, {name.trim().split(/\s+/)[0] || "User"} <span>✦</span>
            </h1>
            <p>Live activity and performance across your workspace.</p>
          </div>
          <div className="welcome-actions">
            <button
              type="button"
              className="button-secondary"
              disabled
              title="Date filtering is coming soon"
            >
              <CalendarDays size={15} /> All time <ChevronDown size={14} />
            </button>
            <button
              type="button"
              className="button-primary"
              disabled
              title="Quick create is coming soon"
            >
              <Plus size={16} /> Create new
            </button>
          </div>
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <div className="metric-grid">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <article className="metric-card" key={card.label}>
                <div className="metric-top">
                  <span>{card.label}</span>
                  <span className={`metric-icon ${card.tone}`}>
                    <Icon size={17} />
                  </span>
                </div>
                <div className="metric-value">{card.value}</div>
                <div className="metric-foot">
                  <span>{card.note}</span>
                </div>
              </article>
            );
          })}
        </div>

        <div className="dashboard-grid">
          <article className="panel revenue-panel">
            <div className="panel-heading">
              <div>
                <h2>Revenue overview</h2>
                <p>Current pipeline and won revenue</p>
              </div>
              <button
                type="button"
                className="select-button"
                disabled
                title="Date filters are coming soon"
              >
                All time <ChevronDown size={13} />
              </button>
            </div>
            <div className="revenue-summary">
              <strong>{loading ? "—" : formatMoney(m.won_revenue, currency)}</strong>
              <span className="positive">{amount(m.open_deals)} open deals</span>
              <small>Won revenue recorded in this workspace</small>
            </div>
            <div className="revenue-kpis">
              <div>
                <span>Open pipeline value</span>
                <b>{loading ? "—" : formatMoney(m.open_deal_value, currency)}</b>
              </div>
              <div>
                <span>Open tasks</span>
                <b>{loading ? "—" : amount(m.open_tasks).toLocaleString("en-IN")}</b>
              </div>
              <div>
                <span>Activities logged</span>
                <b>{loading ? "—" : amount(m.activities).toLocaleString("en-IN")}</b>
              </div>
            </div>
          </article>

          <article className="panel source-panel">
            <div className="panel-heading">
              <div>
                <h2>Lead sources</h2>
                <p>Distribution of recorded lead sources</p>
              </div>
              <button
                type="button"
                className="more-button"
                disabled
                title="More actions are coming soon"
                aria-label="More actions coming soon"
              >
                <MoreHorizontal size={19} />
              </button>
            </div>
            <div className="source-total">
              <b>{loading ? "—" : amount(m.leads).toLocaleString("en-IN")}</b>
              <small>Total leads</small>
            </div>
            <div className="legend">
              {loading ? (
                <p>Loading sources…</p>
              ) : summary?.leadSources.length ? (
                summary.leadSources.map((source) => (
                  <div className="source-row" key={source.name}>
                    <span>{source.name}</span>
                    <b>{source.percent}%</b>
                    <div className="source-bar">
                      <i style={{ width: `${source.percent}%` }} />
                    </div>
                  </div>
                ))
              ) : (
                <p>No lead source data yet.</p>
              )}
            </div>
          </article>
        </div>

        <div className="bottom-grid">
          <article className="panel deals-panel">
            <div className="panel-heading">
              <div>
                <h2>Recent deals</h2>
                <p>Latest opportunities in your pipeline</p>
              </div>
              <Link className="text-link" href="/app/deals">
                View all <ArrowUpRight size={14} />
              </Link>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>DEAL NAME</th>
                    <th>COMPANY</th>
                    <th>VALUE</th>
                    <th>STAGE</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={4}>Loading deals…</td>
                    </tr>
                  ) : summary?.recentDeals.length ? (
                    summary.recentDeals.map((deal) => (
                      <tr key={deal.id}>
                        <td>
                          <b>{deal.title}</b>
                          <small>{new Date(deal.created_at).toLocaleDateString()}</small>
                        </td>
                        <td>{deal.company?.name ?? "—"}</td>
                        <td className="deal-value">
                          {formatMoney(deal.value, deal.currency || currency)}
                        </td>
                        <td>
                          <span className="stage stage-blue">{deal.stage?.name ?? deal.status}</span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4}>No deals recorded yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </article>

          <article className="panel activity-panel">
            <div className="panel-heading">
              <div>
                <h2>Recent activity</h2>
                <p>Latest customer interactions</p>
              </div>
              <button
                type="button"
                className="more-button"
                disabled
                title="More actions are coming soon"
                aria-label="More actions coming soon"
              >
                <MoreHorizontal size={19} />
              </button>
            </div>
            <div className="activity-list">
              {loading ? (
                <p>Loading activity…</p>
              ) : summary?.recentActivities.length ? (
                summary.recentActivities.map((item) => (
                  <div className="activity-item" key={item.id}>
                    <span className="avatar avatar-violet">{getInitials(item.type)}</span>
                    <div>
                      <p>
                        <b>{item.subject}</b>
                        {item.contact
                          ? ` · ${item.contact.first_name} ${item.contact.last_name ?? ""}`
                          : item.deal
                            ? ` · ${item.deal.title}`
                            : ""}
                      </p>
                      <small>
                        {item.type} · {new Date(item.occurred_at).toLocaleString()}
                      </small>
                    </div>
                  </div>
                ))
              ) : (
                <p>No activities recorded yet.</p>
              )}
            </div>
            <Link className="activity-all" href="/app/activities">
              View activity log <ArrowUpRight size={13} />
            </Link>
          </article>
        </div>

        <footer>
          © 2026 SINC CRM <span>Built for better business relationships.</span>
          <span className="footer-right">Privacy · Terms · Status</span>
        </footer>
      </div>
    </CrmShell>
  );
}
