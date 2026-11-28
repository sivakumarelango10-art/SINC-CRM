"use client";
import {useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import {createBrowserClient} from "@supabase/ssr";
export function ResetPasswordForm(){
 const router=useRouter();const [password,setPassword]=useState("");const [confirm,setConfirm]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [success,setSuccess]=useState("");
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setError("");setSuccess("");if(password!==confirm){setError("Passwords do not match.");return;}setBusy(true);try{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)throw new Error("Supabase is not configured.");
  const supabase=createBrowserClient(url,key);const {data:{user},error:sessionError}=await supabase.auth.getUser();if(sessionError||!user)throw new Error("Your recovery link is invalid or expired. Request a new one.");
  const {error:updateError}=await supabase.auth.updateUser({password});if(updateError)throw updateError;
  setSuccess("Password updated. Redirecting to sign in…");await supabase.auth.signOut();setTimeout(()=>router.replace("/login"),900);
 }catch(e){setError(e instanceof Error?e.message:"Unable to update password.");}finally{setBusy(false);}}
 return <form className="auth-form" onSubmit={submit}><label>New password<input type="password" minLength={10} autoComplete="new-password" required value={password} onChange={e=>setPassword(e.target.value)} /></label><label>Confirm password<input type="password" minLength={10} autoComplete="new-password" required value={confirm} onChange={e=>setConfirm(e.target.value)} /></label>{error&&<p className="auth-error" role="alert">{error}</p>}{success&&<p className="auth-success" role="status">{success}</p>}<button className="button-primary auth-submit" disabled={busy}>{busy?"Updating…":"Update password"}</button></form>;
}
