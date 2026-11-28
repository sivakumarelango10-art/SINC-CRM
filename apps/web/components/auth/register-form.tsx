"use client";
import { useState,type FormEvent } from "react";
import { createBrowserClient } from "@supabase/ssr";

export function RegisterForm() {
 const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
 const [busy,setBusy]=useState(false); const [message,setMessage]=useState(""); const [error,setError]=useState("");
 async function submit(e:FormEvent<HTMLFormElement>) {
  e.preventDefault();setBusy(true);setError("");setMessage("");
  try {
   const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
   if(!url||!key)throw new Error("Registration is not configured yet. Add your Supabase project settings.");
   const supabase=createBrowserClient(url,key);
   const {error:signupError}=await supabase.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:`${window.location.origin}/auth/callback?next=/app/onboarding`}});
   if(signupError)throw signupError;
   setMessage("Check your inbox to verify your email, then sign in and create your workspace.");
  } catch(err){setError(err instanceof Error?err.message:"Unable to create account.");}
  finally{setBusy(false);}
 }
 return <form className="auth-form" onSubmit={submit}>
  <label>Full name<input autoComplete="name" required value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/></label>
  <label>Work email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com"/></label>
  <label>Password<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
  {error&&<p className="auth-error" role="alert">{error}</p>}{message&&<p className="auth-success" role="status">{message}</p>}
  <button className="button-primary auth-submit" disabled={busy}>{busy?"Creating account…":"Create account"}</button>
 </form>;
}
