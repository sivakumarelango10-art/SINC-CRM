"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-eyebrow">APPLICATION ERROR</div>
        <h1>Something went wrong</h1>
        <p className="auth-copy">
          SINC CRM encountered an unexpected error. Try reloading this view or returning to sign in.
        </p>
        <div className="auth-actions-inline">
          <button type="button" className="button-primary" onClick={() => reset()}>
            Try again
          </button>
          <a className="button-secondary" href="/login">
            Go to sign in
          </a>
        </div>
      </section>
    </main>
  );
}
