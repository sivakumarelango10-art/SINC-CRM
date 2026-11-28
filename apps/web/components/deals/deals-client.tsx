"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BriefcaseBusiness, Plus, RefreshCw, Search } from "lucide-react";
import { PaginationBar } from "@/components/pagination-bar";

type Stage = { id: string; name: string; position: number; probability: number; color: string };
type Pipeline = { id: string; name: string; is_default: boolean; stages: Stage[] };
type CompanyOption = { id: string; name: string };
type Deal = {
  id: string;
  title: string;
  value: number | string;
  currency: string;
  status: "OPEN" | "WON" | "LOST";
  expected_close: string | null;
  created_at: string;
  pipeline: { name: string } | null;
  stage: { name: string; probability: number; color: string } | null;
  company: { name: string } | null;
};

function formatDealValue(value: number | string, currency: string) {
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

export function DealsClient({ canCreate, currency = "INR" }: { canCreate: boolean; currency?: string }) {
  const [rows, setRows] = useState<Deal[]>([]);
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("OPEN");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [title, setTitle] = useState("");
  const [value, setValue] = useState("");
  const [pipelineId, setPipelineId] = useState("");
  const [stageId, setStageId] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [expectedClose, setExpectedClose] = useState("");

  const selectedPipeline = useMemo(
    () => pipelines.find((p) => p.id === pipelineId) ?? pipelines[0],
    [pipelines, pipelineId]
  );
  const availableStages = selectedPipeline?.stages ?? [];

  useEffect(() => {
    let active = true;
    const loadOptions = async () => {
      try {
        const response = await fetch("/api/deals/options", { cache: "no-store" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Unable to load pipelines");
        if (active) {
          const nextPipelines = (json.data ?? []) as Pipeline[];
          setPipelines(nextPipelines);
          setCompanies((json.companies ?? []) as CompanyOption[]);
          if (nextPipelines[0]) {
            setPipelineId((prev) => prev || nextPipelines[0].id);
            setStageId((prev) => prev || (nextPipelines[0].stages?.[0]?.id ?? ""));
          }
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load pipelines");
      }
    };
    void loadOptions();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setError("");
      try {
        const query = new URLSearchParams({
          page: String(page),
          limit: "20",
          search,
          status,
        });
        const dealsResponse = await fetch(`/api/deals?${query}`, { cache: "no-store" });
        const dealsJson = await dealsResponse.json();
        if (!dealsResponse.ok) throw new Error(dealsJson.error ?? "Unable to load deals");
        if (active) {
          setRows(dealsJson.data ?? []);
          setTotal(dealsJson.total ?? 0);
          setTotalPages(dealsJson.totalPages ?? 1);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load deals");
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
      const response = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          pipelineId,
          stageId,
          value: Number(value),
          companyId: companyId || undefined,
          expectedClose: expectedClose || undefined,
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Unable to create deal");
      setShowForm(false);
      setTitle("");
      setValue("");
      setCompanyId("");
      setExpectedClose("");
      setLoading(true);
      setStatus("OPEN");
      setPage(1);
      setRefreshKey((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create deal");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="crm-module">
      <header className="module-header">
        <div>
          <div className="eyebrow">REVENUE OPERATIONS</div>
          <h1>Deals</h1>
          <p>Track opportunities across your sales pipeline.</p>
        </div>
        {canCreate && (
          <button type="button" className="button-primary" onClick={() => setShowForm((v) => !v)}>
            <Plus size={15} /> Add deal
          </button>
        )}
      </header>
      <section className="panel module-panel">
        <div className="module-toolbar">
          <div className="module-search">
            <Search size={15} />
            <input
              aria-label="Search deals"
              placeholder="Search deal title…"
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
            aria-label="Filter deals by status"
            value={status}
            onChange={(e) => {
              setLoading(true);
              setPage(1);
              setStatus(e.target.value);
            }}
          >
            <option value="">All statuses</option>
            <option value="OPEN">Open</option>
            <option value="WON">Won</option>
            <option value="LOST">Lost</option>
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
              Deal title
              <input required maxLength={180} value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label>
              Value ({currency})
              <input
                required
                type="number"
                min="0"
                max="1000000000"
                step="0.01"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
            <label>
              Pipeline
              <select
                required
                value={pipelineId}
                onChange={(e) => {
                  const next = pipelines.find((p) => p.id === e.target.value);
                  setPipelineId(e.target.value);
                  setStageId(next?.stages?.[0]?.id ?? "");
                }}
              >
                {pipelines.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Stage
              <select required value={stageId} onChange={(e) => setStageId(e.target.value)}>
                {availableStages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            {companies.length > 0 && (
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
            <label>
              Expected close
              <input type="date" value={expectedClose} onChange={(e) => setExpectedClose(e.target.value)} />
            </label>
            <div className="contact-form-actions">
              <button type="button" className="button-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="button-primary" disabled={saving || !pipelines.length || !stageId}>
                {saving ? "Saving…" : "Save deal"}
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
          <p className="module-empty">Loading deals…</p>
        ) : rows.length === 0 ? (
          <div className="module-empty">
            <BriefcaseBusiness size={25} />
            <b>No deals found</b>
            <span>Create your first opportunity or change the filters.</span>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>DEAL</th>
                    <th>COMPANY</th>
                    <th>PIPELINE / STAGE</th>
                    <th>STATUS</th>
                    <th>VALUE</th>
                    <th>EXPECTED CLOSE</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <b>{d.title}</b>
                        <small>{new Date(d.created_at).toLocaleDateString()}</small>
                      </td>
                      <td>{d.company?.name ?? "—"}</td>
                      <td>
                        <b>{d.pipeline?.name ?? "—"}</b>
                        <small>{d.stage?.name ?? "—"}</small>
                      </td>
                      <td>
                        <span className="stage stage-blue">{d.status}</span>
                      </td>
                      <td>{formatDealValue(d.value, d.currency || currency)}</td>
                      <td>{d.expected_close ? new Date(d.expected_close).toLocaleDateString() : "—"}</td>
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
