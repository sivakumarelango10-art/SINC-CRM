import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return <main className="auth-screen">
    <section className="auth-card">
      <Link href="/" className="auth-brand"><span className="brand-mark">S</span> SINC CRM</Link>
      <div className="auth-eyebrow">WELCOME BACK</div>
      <h1>Sign in to your workspace</h1>
      <p className="auth-copy">Pick up where you left off.</p>
      <LoginForm />
      <div className="auth-bottom">New to SINC CRM? <Link href="/register">Create an account</Link></div>
    </section>
  </main>;
}
