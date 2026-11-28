"use client";
import { useEffect, useRef, useState } from "react";
import { Building2, ChevronDown, Check } from "lucide-react";

type Workspace = {
  organization_id: string;
  role: string;
  organization: { name: string; currency: string } | null;
};

export function WorkspaceSwitcher({ currentName }: { currentName: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [items, setItems] = useState<Workspace[]>([]);
  const [activeId, setActiveId] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch("/api/workspaces", { cache: "no-store" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Unable to load workspaces");
        if (active) {
          setItems(json.data ?? []);
          setActiveId(json.activeOrganizationId ?? "");
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load workspaces");
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [open]);

  async function activate(id: string) {
    if (id === activeId) {
      setOpen(false);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/workspaces/active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: id }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Unable to switch workspace");
      setActiveId(id);
      setOpen(false);
      // Full navigation clears all client-side state/cache from the previous tenant.
      window.location.replace("/app/dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to switch workspace");
      setBusy(false);
    }
  }

  return (
    <div className="workspace-switcher" ref={containerRef}>
      <button
        className="workspace"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        disabled={busy}
      >
        <div className="workspace-logo">
          <Building2 size={16} />
        </div>
        <span>
          <b>{currentName}</b>
          <small>{items.length > 1 ? `${items.length} workspaces` : "CRM workspace"}</small>
        </span>
        <ChevronDown size={15} />
      </button>
      {open && (
        <div className="workspace-menu" role="menu">
          {items.length === 0 ? (
            <p>No workspaces found.</p>
          ) : (
            items.map((item) => (
              <button
                key={item.organization_id}
                type="button"
                role="menuitem"
                disabled={busy}
                onClick={() => void activate(item.organization_id)}
              >
                <span>
                  <b>{item.organization?.name ?? "Workspace"}</b>
                  <small>{item.role}</small>
                </span>
                {item.organization_id === activeId && <Check size={15} />}
              </button>
            ))
          )}
          {error && (
            <p className="workspace-menu-error" role="alert">
              {error}
            </p>
          )}
          <a className="workspace-create" href="/app/onboarding">
            + Create a workspace
          </a>
        </div>
      )}
    </div>
  );
}
