"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Plus, Search, Users, RefreshCw } from "lucide-react";
import { PaginationBar } from "@/components/pagination-bar";

type CompanyOption = { id: string; name: string };
type Contact = {
  id: string;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  source: string | null;
  company_id: string | null;
  company?: { id: string; name: string } | null;
  created_at: string;
};

export function ContactsClient({
  canCreate,
  canViewCompanies,
}: {
  canCreate: boolean;
  canViewCompanies: boolean;
}) {
  const [rows, setRows] = useState<Contact[]>([]);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [companyId, setCompanyId] = useState("");

  useEffect(() => {
    if (!canCreate || !canViewCompanies) return;
    let active = true;
    const loadCompanies = async () => {
      try {
        const response = await fetch("/api/companies?page=1&limit=100", { cache: "no-store" });
        const json = await response.json();
        if (response.ok && active) {
          setCompanies(json.data ?? []);
        }
      } catch {
        // Optional dropdown; contact creation still works without linking a company.
      }
    };
    void loadCompanies();
    return () => {
      active = false;
    };
  }, [canCreate, canViewCompanies]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setError("");
      try {
        const q = new URLSearchParams({ page: String(page), limit: "20", search });
        const response = await fetch(`/api/contacts?${q}`, { cache: "no-store" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Unable to load contacts");
        if (active) {
          setRows(json.data ?? []);
          setTotal(json.total ?? 0);
          setTotalPages(json.totalPages ?? 1);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load contacts");
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [search, page, refreshKey]);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          phone,
          jobTitle,
          companyId: companyId || undefined,
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Unable to create contact");
      setShowForm(false);
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setJobTitle("");
      setCompanyId("");
      setLoading(true);
      setSearch("");
      setPage(1);
      setRefreshKey((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create contact");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="crm-module">
      <header className="module-header">
        <div>
          <div className="eyebrow">RELATIONSHIP MANAGEMENT</div>
          <h1>Contacts</h1>
          <p>Manage the people behind your customer relationships.</p>
        </div>
        {canCreate && (
          <button type="button" className="button-primary" onClick={() => setShowForm((v) => !v)}>
            <Plus size={15} /> Add contact
          </button>
        )}
      </header>
      <section className="panel module-panel">
        <div className="module-toolbar">
          <div className="module-search">
            <Search size={15} />
            <input
              aria-label="Search contacts"
              placeholder="Search name or email…"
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
              First name
              <input required maxLength={100} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </label>
            <label>
              Last name
              <input maxLength={100} value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </label>
            <label>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label>
              Phone
              <input maxLength={32} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <label>
              Job title
              <input maxLength={120} value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
            </label>
            {canViewCompanies && (
              <label>
                Company
                <select value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
                  <option value="">No company linked</option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="contact-form-actions">
              <button type="button" className="button-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="button-primary" disabled={saving}>
                {saving ? "Saving…" : "Save contact"}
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
          <p className="module-empty">Loading contacts…</p>
        ) : rows.length === 0 ? (
          <div className="module-empty">
            <Users size={25} />
            <b>No contacts found</b>
            <span>Add your first contact or change the search.</span>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>NAME</th>
                    <th>COMPANY</th>
                    <th>EMAIL</th>
                    <th>PHONE</th>
                    <th>JOB TITLE</th>
                    <th>CREATED</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <b>
                          {c.first_name} {c.last_name ?? ""}
                        </b>
                      </td>
                      <td>{c.company?.name ?? "—"}</td>
                      <td>{c.email ?? "—"}</td>
                      <td>{c.phone ?? "—"}</td>
                      <td>{c.job_title ?? "—"}</td>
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
