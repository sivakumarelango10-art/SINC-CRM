"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function WorkspaceForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: rpcError } = await supabase.rpc("create_workspace", {
        workspace_name: name,
        workspace_slug: null,
        workspace_currency: "INR",
        workspace_timezone: "Asia/Kolkata",
      });
      if (rpcError) throw rpcError;
      if (!data) throw new Error("Workspace was not created. Please try again.");

      const activation = await fetch("/api/workspaces/active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: data }),
      });
      if (!activation.ok) {
        throw new Error(
          "Workspace was created but could not be selected. Please refresh and choose it from the workspace switcher."
        );
      }
      router.replace("/app/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create workspace.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label>
        Workspace name
        <input
          required
          minLength={2}
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. SINC Studio"
        />
      </label>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <button className="button-primary auth-submit" disabled={busy}>
        {busy ? "Creating workspace…" : "Create workspace"}
      </button>
    </form>
  );
}
