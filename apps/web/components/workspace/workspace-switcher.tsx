"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {Building2,ChevronDown,Check} from "lucide-react";
type Workspace={organization_id:string;role:string;organization:{name:string;currency:string}|null};
export function WorkspaceSwitcher({currentName}:{currentName:string}){
 const router=useRouter();
 const [items,setItems]=useState<Workspace[]>([]),[activeId,setActiveId]=useState(""),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let active=true;const load=async()=>{try{const response=await fetch("/api/workspaces",{cache:"no-store"});const json=await response.json();if(!response.ok)throw new Error(json.error??"Unable to load workspaces");if(active){setItems(json.data??[]);setActiveId(json.activeOrganizationId??"");}}catch(e){if(active)setError(e instanceof Error?e.message:"Unable to load workspaces");}};void load();return()=>{active=false};},[]);
 async function activate(id:string){if(id===activeId){setOpen(false);return;}setBusy(true);setError("");try{const response=await fetch("/api/workspaces/active",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({organizationId:id})});const json=await response.json();if(!response.ok)throw new Error(json.error??"Unable to switch workspace");router.replace("/app/dashboard");router.refresh();}catch(e){setError(e instanceof Error?e.message:"Unable to switch workspace");setBusy(false);}}
 return <div className="workspace-switcher"><button className="workspace" type="button" aria-expanded={open} onClick={()=>setOpen(value=>!value)} disabled={busy}><div className="workspace-logo"><Building2 size={16}/></div><span><b>{currentName}</b><small>{items.length>1?`${items.length} workspaces`:"CRM workspace"}</small></span><ChevronDown size={15}/></button>
 {open&&<div className="workspace-menu" role="menu">{items.length===0?<p>No workspaces found.</p>:items.map(item=><button key={item.organization_id} type="button" role="menuitem" disabled={busy} onClick={()=>void activate(item.organization_id)}><span><b>{item.organization?.name??"Workspace"}</b><small>{item.role}</small></span>{item.organization_id===activeId&&<Check size={15}/>}</button>)}{error&&<p className="workspace-menu-error" role="alert">{error}</p>}<a className="workspace-create" href="/app/onboarding">+ Create a workspace</a></div>}
 </div>;
}
