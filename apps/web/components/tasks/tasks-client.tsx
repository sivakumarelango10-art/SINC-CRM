"use client";
import { useEffect, useState, type FormEvent } from "react";
import { ListTodo, Plus, RefreshCw, Search } from "lucide-react";
import { PaginationBar } from "@/components/pagination-bar";

type Task = {
  id: string;
  title: string;
  description: string | null;
  status: "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  due_at: string | null;
  assigned_to_id: string | null;
  created_at: string;
  updated_at: string;
};

const statuses = ["TODO", "IN_PROGRESS", "DONE", "CANCELLED"] as const;
const priorities = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export function TasksClient({ canManage }: { canManage: boolean }) {
  const [rows, setRows] = useState<Task[]>([]);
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

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<(typeof priorities)[number]>("MEDIUM");
  const [dueAt, setDueAt] = useState("");

  useEffect(() => {
    let active = true;
    const run = async () => {
      setError("");
      try {
        const query = new URLSearchParams({ page: String(page), limit: "20", search });
        if (status) query.set("status", status);
        const response = await fetch(`/api/tasks?${query}`, { cache: "no-store" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Unable to load tasks");
        if (active) {
          setRows(json.data ?? []);
          setTotal(json.total ?? 0);
          setTotalPages(json.totalPages ?? 1);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load tasks");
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
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, priority, dueAt: dueAt || undefined }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Unable to create task");
      setShowForm(false);
      setTitle("");
      setDescription("");
      setPriority("MEDIUM");
      setDueAt("");
      setLoading(true);
      setStatus("");
      setPage(1);
      setRefreshKey((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create task");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, nextStatus: Task["status"]) {
    setError("");
    try {
      const response = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: nextStatus }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Unable to update task");
      setRows((current) =>
        current.flatMap((task) =>
          task.id !== id ? [task] : status && status !== nextStatus ? [] : [json.data]
        )
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update task");
    }
  }

  return (
    <div className="crm-module">
      <header className="module-header">
        <div>
          <div className="eyebrow">TEAM PRODUCTIVITY</div>
          <h1>Tasks</h1>
          <p>Plan follow-ups and keep important work moving.</p>
        </div>
        {canManage && (
          <button type="button" className="button-primary" onClick={() => setShowForm((v) => !v)}>
            <Plus size={15} /> Add task
          </button>
        )}
      </header>
      <section className="panel module-panel">
        <div className="module-toolbar">
          <div className="module-search">
            <Search size={15} />
            <input
              aria-label="Search tasks"
              placeholder="Search task title…"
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
            aria-label="Filter tasks by status"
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
              setRefreshKey((v) => v + 1);
            }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {showForm && canManage && (
          <form className="contact-form" onSubmit={create}>
            <label>
              Task title
              <input required maxLength={180} value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label>
              Priority
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as (typeof priorities)[number])}
              >
                {priorities.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Due date
              <input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
            </label>
            <label className="task-description">
              Description
              <textarea
                maxLength={5000}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <div className="contact-form-actions">
              <button type="button" className="button-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="button-primary" disabled={saving}>
                {saving ? "Saving…" : "Save task"}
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
          <p className="module-empty">Loading tasks…</p>
        ) : rows.length === 0 ? (
          <div className="module-empty">
            <ListTodo size={25} />
            <b>No tasks found</b>
            <span>Create a task or change the filters.</span>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>TASK</th>
                    <th>PRIORITY</th>
                    <th>DUE DATE</th>
                    <th>STATUS</th>
                    <th>UPDATED</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((task) => (
                    <tr key={task.id}>
                      <td>
                        <b>{task.title}</b>
                        {task.description && <small>{task.description}</small>}
                      </td>
                      <td>
                        <span
                          className={`stage stage-${
                            task.priority === "URGENT" ? "purple" : task.priority === "HIGH" ? "blue" : "green"
                          }`}
                        >
                          {task.priority}
                        </span>
                      </td>
                      <td>{task.due_at ? new Date(task.due_at).toLocaleDateString() : "—"}</td>
                      <td>
                        {canManage ? (
                          <select
                            className="module-filter task-status-select"
                            aria-label={`Status for ${task.title}`}
                            value={task.status}
                            onChange={(e) => void updateStatus(task.id, e.target.value as Task["status"])}
                          >
                            {statuses.map((s) => (
                              <option key={s} value={s}>
                                {s.replace("_", " ")}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="stage stage-blue">{task.status.replace("_", " ")}</span>
                        )}
                      </td>
                      <td>{new Date(task.updated_at).toLocaleDateString()}</td>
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
