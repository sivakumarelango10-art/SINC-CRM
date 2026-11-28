import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";

const errorMessages: Record<string, string> = {
  auth_callback: "Your verification or sign-in link is invalid or has expired. Please try again.",
  auth_config: "Authentication is not configured yet. Please contact your workspace administrator.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const initialError = params.error ? (errorMessages[params.error] ?? "Unable to complete sign in.") : "";

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <Link href="/" className="auth-brand">
          <span className="brand-mark">S</span> SINC CRM
        </Link>
        <div className="auth-eyebrow">WELCOME BACK</div>
        <h1>Sign in to your workspace</h1>
        <p className="auth-copy">Pick up where you left off.</p>
        <LoginForm initialError={initialError} />
        <div className="auth-bottom">
          New to SINC CRM? <Link href="/register">Create an account</Link>
        </div>
      </section>
    </main>
  );
}
