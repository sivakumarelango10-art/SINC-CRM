"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Building2, Plus, RefreshCw, Search } from "lucide-react";
import { PaginationBar } from "@/components/pagination-bar";

type Company = {
  id: string;
  name: string;
  domain: string | null;
  industry: string | null;
  website: string | null;
  phone: string | null;
  email: string | null;
  description: string | null;
  created_at: string;
};

export function CompaniesClient({ canCreate }: { canCreate: boolean }) {
  const [rows, setRows] = useState<Company[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    let active = true;
    const run = async () => {
      setError("");
      try {
        const query = new URLSearchParams({ page: String(page), limit: "20", search });
        const response = await fetch(`/api/companies?${query}`, { cache: "no-store" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Unable to load companies");
        if (active) {
          setRows(json.data ?? []);
          setTotal(json.total ?? 0);
          setTotalPages(json.totalPages ?? 1);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load companies");
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [search, page, refreshKey]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, domain, industry, website, email, phone }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Unable to create company");
      setShowForm(false);
      setName("");
      setDomain("");
      setIndustry("");
      setWebsite("");
      setEmail("");
      setPhone("");
      setLoading(true);
      setSearch("");
      setPage(1);
      setRefreshKey((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create company");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="crm-module">
      <header className="module-header">
        <div>
          <div className="eyebrow">ACCOUNT MANAGEMENT</div>
          <h1>Companies</h1>
          <p>Organize the businesses connected to your customer relationships.</p>
        </div>
        {canCreate && (
          <button type="button" className="button-primary" onClick={() => setShowForm((v) => !v)}>
            <Plus size={15} /> Add company
          </button>
        )}
      </header>
      <section className="panel module-panel">
        <div className="module-toolbar">
          <div className="module-search">
            <Search size={15} />
            <input
              aria-label="Search companies"
              placeholder="Search company name…"
              value={search}
              onChange={(e) => {
                setLoading(true);
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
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
              Company name
              <input required minLength={1} maxLength={180} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              Domain
              <input maxLength={180} value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" />
            </label>
            <label>
              Industry
              <input maxLength={100} value={industry} onChange={(e) => setIndustry(e.target.value)} />
            </label>
            <label>
              Website
              <input
                type="url"
                maxLength={500}
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
              />
            </label>
            <label>
              Email
              <input type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label>
              Phone
              <input maxLength={32} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <div className="contact-form-actions">
              <button type="button" className="button-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="button-primary" disabled={saving}>
                {saving ? "Saving…" : "Save company"}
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
          <p className="module-empty">Loading companies…</p>
        ) : rows.length === 0 ? (
          <div className="module-empty">
            <Building2 size={25} />
            <b>No companies found</b>
            <span>Add your first company or change the search.</span>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>COMPANY</th>
                    <th>DOMAIN</th>
                    <th>INDUSTRY</th>
                    <th>EMAIL</th>
                    <th>CREATED</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <b>{c.name}</b>
                      </td>
                      <td>{c.domain ?? "—"}</td>
                      <td>{c.industry ?? "—"}</td>
                      <td>{c.email ?? "—"}</td>
                      <td>{new Date(c.created_at).toLocaleDateString()}</td>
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
