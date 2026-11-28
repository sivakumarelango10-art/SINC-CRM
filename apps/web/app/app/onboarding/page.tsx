import Link from "next/link";
import { requireUser } from "@/lib/auth/require-user";
import { getWorkspaceContext } from "@/lib/auth/get-workspace-context";
import { WorkspaceForm } from "@/components/workspace/workspace-form";

export default async function OnboardingPage() {
  await requireUser();
  const context = await getWorkspaceContext();

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark">S</span> SINC CRM
        </div>
        <div className="auth-eyebrow">WORKSPACE SETUP</div>
        <h1>Create your workspace</h1>
        <p className="auth-copy">Your workspace is isolated from other SINC CRM customers.</p>
        <WorkspaceForm />
        {context && (
          <div className="auth-actions-inline">
            <Link href="/app/dashboard">Back to dashboard</Link>
          </div>
        )}
      </section>
    </main>
  );
}
