"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Plus, RefreshCw, Search, Target } from "lucide-react";
import { PaginationBar } from "@/components/pagination-bar";

type Lead = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: string | null;
  status: "NEW" | "CONTACTED" | "QUALIFIED" | "UNQUALIFIED" | "CONVERTED";
  score: number;
  estimated_value: number | string | null;
  created_at: string;
};

const statuses = ["NEW", "CONTACTED", "QUALIFIED", "UNQUALIFIED", "CONVERTED"] as const;

function formatEstimate(value: number | string, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 0,
    }).format(Number(value));
  } catch {
    return `${currency || "INR"} ${Number(value).toLocaleString("en-IN")}`;
  }
}

export function LeadsClient({ canCreate, currency = "INR" }: { canCreate: boolean; currency?: string }) {
  const [rows, setRows] = useState<Lead[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [source, setSource] = useState("");
  const [estimatedValue, setEstimatedValue] = useState("");

  useEffect(() => {
    let active = true;
    const run = async () => {
      setError("");
      try {
        const query = new URLSearchParams({ page: String(page), limit: "20", search });
        if (status) query.set("status", status);
        const response = await fetch(`/api/leads?${query}`, { cache: "no-store" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Unable to load leads");
        if (active) {
          setRows(json.data ?? []);
          setTotal(json.total ?? 0);
          setTotalPages(json.totalPages ?? 1);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load leads");
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [search, status, page, refreshKey]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          source,
          estimatedValue: estimatedValue ? Number(estimatedValue) : undefined,
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Unable to create lead");
      setShowForm(false);
      setName("");
      setEmail("");
      setPhone("");
      setSource("");
      setEstimatedValue("");
      setLoading(true);
      setSearch("");
      setStatus("");
      setPage(1);
      setRefreshKey((value) => value + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create lead");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="crm-module">
      <header className="module-header">
        <div>
          <div className="eyebrow">SALES DEVELOPMENT</div>
          <h1>Leads</h1>
          <p>Capture prospects and track them through qualification.</p>
        </div>
        {canCreate && (
          <button type="button" className="button-primary" onClick={() => setShowForm((v) => !v)}>
            <Plus size={15} /> Add lead
          </button>
        )}
      </header>
      <section className="panel module-panel">
        <div className="module-toolbar">
          <div className="module-search">
            <Search size={15} />
            <input
              aria-label="Search leads"
              placeholder="Search lead name…"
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
            aria-label="Filter leads by status"
            value={status}
            onChange={(e) => {
              setLoading(true);
              setPage(1);
              setStatus(e.target.value);
            }}
          >
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s.replace("_", " ")}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="button-secondary"
            onClick={() => {
              setLoading(true);
              setRefreshKey((value) => value + 1);
            }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {showForm && canCreate && (
          <form className="contact-form" onSubmit={create}>
            <label>
              Lead name
              <input required maxLength={180} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              Email
              <input type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label>
              Phone
              <input maxLength={32} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <label>
              Source
              <input
                maxLength={80}
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Website, referral…"
              />
            </label>
            <label>
              Estimated value ({currency})
              <input
                type="number"
                min="0"
                max="1000000000"
                step="0.01"
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
              />
            </label>
            <div className="contact-form-actions">
              <button type="button" className="button-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="button-primary" disabled={saving}>
                {saving ? "Saving…" : "Save lead"}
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
          <p className="module-empty">Loading leads…</p>
        ) : rows.length === 0 ? (
          <div className="module-empty">
            <Target size={25} />
            <b>No leads found</b>
            <span>Add your first lead or change the filters.</span>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>LEAD</th>
                    <th>CONTACT</th>
                    <th>SOURCE</th>
                    <th>STATUS</th>
                    <th>SCORE</th>
                    <th>EST. VALUE</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <b>{l.name}</b>
                        <small>{new Date(l.created_at).toLocaleDateString()}</small>
                      </td>
                      <td>{l.email ?? l.phone ?? "—"}</td>
                      <td>{l.source ?? "—"}</td>
                      <td>
                        <span className="stage stage-blue">{l.status.replace("_", " ")}</span>
                      </td>
                      <td>{l.score}/100</td>
                      <td>{l.estimated_value == null ? "—" : formatEstimate(l.estimated_value, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
