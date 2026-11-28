import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";
export default function RegisterPage() {
 return <main className="auth-screen"><section className="auth-card">
  <Link href="/" className="auth-brand"><span className="brand-mark">S</span> SINC CRM</Link>
  <div className="auth-eyebrow">GET STARTED</div><h1>Create your account</h1><p className="auth-copy">Start your workspace. You can invite your team next.</p>
  <RegisterForm/><div className="auth-bottom">Already have an account? <Link href="/login">Sign in</Link></div>
 </section></main>;
}
