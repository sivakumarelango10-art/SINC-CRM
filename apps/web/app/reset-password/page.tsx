import Link from "next/link";
import {ResetPasswordForm} from "./reset-password-form";
export default function ResetPasswordPage(){return <main className="auth-screen"><section className="auth-card"><Link href="/login" className="auth-brand"><span className="brand-mark">S</span> SINC CRM</Link><div className="auth-eyebrow">ACCOUNT RECOVERY</div><h1>Choose a new password</h1><p className="auth-copy">Use a secure password with at least 10 characters.</p><ResetPasswordForm/></section></main>;}
