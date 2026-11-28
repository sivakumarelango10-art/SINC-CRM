"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";

export function LoginForm() {
  const router = useRouter();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if(!url||!key) throw new Error("Authentication is not configured yet. Add your Supabase project settings.");
      const supabase=createBrowserClient(url,key);
      const {error:authError}=await supabase.auth.signInWithPassword({email,password});
      if(authError) throw authError;
      router.push("/app/dashboard"); router.refresh();
    } catch(e) { setError(e instanceof Error?e.message:"Unable to sign in."); }
    finally { setBusy(false); }
  }
  return <form className="auth-form" onSubmit={submit}>
    <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com"/></label>
    <label>Password<input type="password" autoComplete="current-password" required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password"/></label>
    <div className="auth-row"><span>Use your organization account</span><a href="/forgot-password">Forgot password?</a></div>
    {error&&<p className="auth-error" role="alert">{error}</p>}
    <button className="button-primary auth-submit" disabled={busy}>{busy?"Signing in…":"Sign in"}</button>
  </form>;
}
