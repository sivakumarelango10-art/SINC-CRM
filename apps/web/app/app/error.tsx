"use client";

export default function WorkspaceError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-eyebrow">WORKSPACE UNAVAILABLE</div>
        <h1>Unable to load workspace</h1>
        <p className="auth-copy">
          Confirm your session and database configuration, then retry. No sensitive details were changed.
        </p>
        <div className="auth-actions-inline">
          <button type="button" className="button-primary" onClick={() => reset()}>
            Retry
          </button>
          <a className="button-secondary" href="/app/dashboard">
            Reload dashboard
          </a>
        </div>
      </section>
    </main>
  );
}
