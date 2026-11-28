import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
export default function ForgotPasswordPage(){
 return <main className="auth-screen"><section className="auth-card"><Link href="/" className="auth-brand"><span className="brand-mark">S</span> SINC CRM</Link><div className="auth-eyebrow">ACCOUNT RECOVERY</div><h1>Reset your password</h1><p className="auth-copy">We will send a secure password reset link to your email.</p><ForgotPasswordForm/><div className="auth-bottom"><Link href="/login">Back to sign in</Link></div></section></main>;
}
