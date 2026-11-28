"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Activity, Mail, MessageSquare, Phone, Plus, RefreshCw, Search, StickyNote, Users } from "lucide-react";
import { PaginationBar } from "@/components/pagination-bar";

type ActivityType = "NOTE" | "EMAIL" | "CALL" | "MEETING" | "SMS" | "WHATSAPP" | "SYSTEM";
type ContactOption = { id: string; first_name: string; last_name: string | null; email: string | null };
type DealOption = { id: string; title: string; status: string };
type ActivityRow = {
  id: string;
  type: ActivityType;
  subject: string;
  body: string | null;
  occurred_at: string;
  contact_id: string | null;
  deal_id: string | null;
  contact?: { first_name: string; last_name: string | null } | null;
  deal?: { title: string } | null;
};

const createTypes: ActivityType[] = ["NOTE", "EMAIL", "CALL", "MEETING", "SMS", "WHATSAPP"];
const filterTypes: ActivityType[] = [...createTypes, "SYSTEM"];
const icons = {
  NOTE: StickyNote,
  EMAIL: Mail,
  CALL: Phone,
  MEETING: Users,
  SMS: MessageSquare,
  WHATSAPP: MessageSquare,
  SYSTEM: Activity,
};

export function ActivitiesClient({ canCreate }: { canCreate: boolean }) {
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [activityType, setActivityType] = useState<ActivityType>("NOTE");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [occurredAt, setOccurredAt] = useState("");
  const [contactId, setContactId] = useState("");
  const [dealId, setDealId] = useState("");
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [deals, setDeals] = useState<DealOption[]>([]);
  const [optionsError, setOptionsError] = useState("");
  const [optionsLoading, setOptionsLoading] = useState(true);

  useEffect(() => {
    if (!canCreate) return;
    let active = true;
    const load = async () => {
      try {
        const response = await fetch("/api/activities/options", { cache: "no-store" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Unable to load contact and deal options");
        if (active) {
          setContacts(json.contacts ?? []);
          setDeals(json.deals ?? []);
        }
      } catch (e) {
        if (active) setOptionsError(e instanceof Error ? e.message : "Unable to load activity links");
      } finally {
        if (active) setOptionsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [canCreate]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setError("");
      try {
        const query = new URLSearchParams({ page: String(page), limit: "20", search });
        if (type) query.set("type", type);
        const response = await fetch(`/api/activities?${query}`, { cache: "no-store" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Unable to load activities");
        if (active) {
          setRows(json.data ?? []);
          setTotal(json.total ?? 0);
          setTotalPages(json.totalPages ?? 1);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load activities");
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [search, type, page, refreshKey]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: activityType,
          subject,
          body,
          occurredAt: occurredAt || undefined,
          contactId: contactId || undefined,
          dealId: dealId || undefined,
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Unable to log activity");
      setShowForm(false);
      setActivityType("NOTE");
      setSubject("");
      setBody("");
      setOccurredAt("");
      setContactId("");
      setDealId("");
      setLoading(true);
      setSearch("");
      setType("");
      setPage(1);
      setRefreshKey((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to log activity");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="crm-module">
      <header className="module-header">
        <div>
          <div className="eyebrow">CUSTOMER HISTORY</div>
          <h1>Activities</h1>
          <p>Keep a clear timeline of calls, meetings and customer interactions.</p>
        </div>
        {canCreate && (
          <button type="button" className="button-primary" onClick={() => setShowForm((v) => !v)}>
            <Plus size={15} /> Log activity
          </button>
        )}
      </header>
      <section className="panel module-panel">
        <div className="module-toolbar">
          <div className="module-search">
            <Search size={15} />
            <input
              aria-label="Search activities"
              placeholder="Search activity subject…"
              value={search}
              onChange={(e) => {
                setLoading(true);
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
          <select
            className="module-filter"
            aria-label="Filter activity type"
            value={type}
            onChange={(e) => {
              setLoading(true);
              setPage(1);
              setType(e.target.value);
            }}
          >
            <option value="">All activity types</option>
            {filterTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="button-secondary"
            onClick={() => {
              setLoading(true);
              setRefreshKey((v) => v + 1);
            }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {showForm && canCreate && (
          <form className="contact-form" onSubmit={create}>
            <label>
              Activity type
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as ActivityType)}
              >
                {createTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Subject
              <input required maxLength={180} value={subject} onChange={(e) => setSubject(e.target.value)} />
            </label>
            <label>
              Occurred at
              <input
                type="datetime-local"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
              />
            </label>
            <label>
              Link contact
              <select
                value={contactId}
                onChange={(e) => setContactId(e.target.value)}
                disabled={optionsLoading}
              >
                <option value="">No contact linked</option>
                {contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.first_name} {contact.last_name ?? ""}
                    {contact.email ? ` · ${contact.email}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Link deal
              <select value={dealId} onChange={(e) => setDealId(e.target.value)} disabled={optionsLoading}>
                <option value="">No deal linked</option>
                {deals.map((deal) => (
                  <option key={deal.id} value={deal.id}>
                    {deal.title} · {deal.status}
                  </option>
                ))}
              </select>
            </label>
            {optionsError && (
              <p className="auth-error" role="alert">
                {optionsError}
              </p>
            )}
            <label className="task-description">
              Details
              <textarea
                rows={3}
                maxLength={5000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </label>
            <div className="contact-form-actions">
              <button type="button" className="button-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="button-primary" disabled={saving}>
                {saving ? "Saving…" : "Save activity"}
              </button>
            </div>
          </form>
        )}

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        {loading ? (
          <p className="module-empty">Loading activity timeline…</p>
        ) : rows.length === 0 ? (
          <div className="module-empty">
            <Activity size={25} />
            <b>No activities found</b>
            <span>Log your first customer interaction or change the filters.</span>
          </div>
        ) : (
          <>
            <div className="activity-timeline">
              {rows.map((item) => {
                const Icon = icons[item.type];
                return (
                  <article className="timeline-item" key={item.id}>
                    <span className="timeline-icon">
                      <Icon size={16} />
                    </span>
                    <div className="timeline-content">
                      <div className="timeline-top">
                        <b>{item.subject}</b>
                        <span>{new Date(item.occurred_at).toLocaleString()}</span>
                      </div>
                      <div className="timeline-meta">
                        <span>{item.type}</span>
                        {item.contact && (
                          <span>
                            {item.contact.first_name} {item.contact.last_name ?? ""}
                          </span>
                        )}
                        {item.deal && <span>{item.deal.title}</span>}
                      </div>
                      {item.body && <p>{item.body}</p>}
                    </div>
                  </article>
                );
              })}
            </div>
            <PaginationBar
              page={page}
              totalPages={totalPages}
              total={total}
              loading={loading}
              onPageChange={(nextPage) => {
                setLoading(true);
                setPage(nextPage);
              }}
            />
          </>
        )}
      </section>
    </div>
  );
}
