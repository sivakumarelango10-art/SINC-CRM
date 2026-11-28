"use client";

import {useEffect,useState} from "react";
import {Activity,ArrowUpRight,Bell,CalendarDays,ChevronDown,Command,Contact,LayoutDashboard,ListTodo,MoreHorizontal,Plus,Search,Sparkles,Target,Users,Building2,BriefcaseBusiness,TrendingUp} from "lucide-react";

type Deal={id:string;title:string;value:number|string;currency:string;status:string;created_at:string;pipeline:{name:string}|null;stage:{name:string}|null;company:{name:string}|null};
type ActivityRow={id:string;type:string;subject:string;body:string|null;occurred_at:string;contact:{first_name:string;last_name:string|null}|null;deal:{title:string}|null};
type DashboardSummary={workspaceName:string;userName:string;role:string;currency:string;metrics:Record<string,number|string>;recentDeals:Deal[];recentActivities:ActivityRow[];leadSources:{name:string;count:number;percent:number}[]};
const nav=[{label:"Overview",icon:LayoutDashboard,active:true},{label:"Contacts",icon:Contact},{label:"Companies",icon:Building2},{label:"Leads",icon:Target},{label:"Deals",icon:BriefcaseBusiness},{label:"Tasks",icon:ListTodo},{label:"Activities",icon:Activity}];
function Avatar({initials,tone="violet"}:{initials:string;tone?:string}){return <span className={`avatar avatar-${tone}`}>{initials}</span>;}
function initials(name:string){return name.trim().split(/\\s+/).map(part=>part[0]).slice(0,2).join("").toUpperCase()||"U";}
function amount(value:unknown){const n=Number(value??0);return Number.isFinite(n)?n:0;}
function formatMoney(value:unknown,currency:string){const n=amount(value);try{return new Intl.NumberFormat("en-IN",{style:"currency",currency:currency||"INR",maximumFractionDigits:0}).format(n);}catch{return `${currency||"INR"} ${n.toLocaleString("en-IN")}`;}}
export function CRMOverview(){
 const [summary,setSummary]=useState<DashboardSummary|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{let active=true;const load=async()=>{try{const response=await fetch("/api/dashboard/summary",{cache:"no-store"});const json=await response.json();if(!response.ok)throw new Error(json.error??"Dashboard data is unavailable");if(active)setSummary(json.data as DashboardSummary);}catch(e){if(active)setError(e instanceof Error?e.message:"Dashboard data is unavailable");}finally{if(active)setLoading(false);}};void load();return()=>{active=false};},[]);
 const name=summary?.userName??"User",workspace=summary?.workspaceName??"Workspace",currency=summary?.currency??"INR",m=summary?.metrics??{};
 const cards=[
  {label:"Total contacts",value:loading?"—":amount(m.contacts).toLocaleString("en-IN"),note:"Active contacts",icon:Users,tone:"violet"},
  {label:"Qualified leads",value:loading?"—":amount(m.qualified_leads).toLocaleString("en-IN"),note:`${amount(m.leads).toLocaleString("en-IN")} total leads`,icon:Target,tone:"blue"},
  {label:"Open opportunities",value:loading?"—":amount(m.open_deals).toLocaleString("en-IN"),note:`${formatMoney(m.open_deal_value,currency)} pipeline value`,icon:BriefcaseBusiness,tone:"green"},
  {label:"Won revenue",value:loading?"—":formatMoney(m.won_revenue,currency),note:"Won deals to date",icon:TrendingUp,tone:"amber"}
 ];
 return <main className="shell">
  <aside className="sidebar">
   <div className="brand"><div className="brand-mark"><Command size={19}/></div><span>SINC<span className="brand-light"> CRM</span></span></div>
   <button className="workspace" disabled title="Workspace switching is coming soon"><div className="workspace-logo">{initials(workspace).slice(0,1)}</div><span><b>{workspace}</b><small>CRM workspace</small></span><ChevronDown size={15}/></button>
   <div className="nav-label">WORKSPACE</div>
   <nav>{nav.map(({label,icon:Icon,active})=><a key={label} className={active?"nav-item active":"nav-item"} href={label==="Contacts"?"/app/contacts":label==="Companies"?"/app/companies":label==="Leads"?"/app/leads":label==="Deals"?"/app/deals":label==="Tasks"?"/app/tasks":label==="Activities"?"/app/activities":"/app/dashboard"}><Icon size={17}/><span>{label}</span></a>)}</nav>
   <div className="sidebar-bottom">
    <div className="upgrade"><div className="upgrade-icon"><Sparkles size={16}/></div><b>Unlock more with Pro</b><p>Get advanced insights and unlimited workflows.</p><button disabled title="Plan management is coming soon">Explore plans <ArrowUpRight size={13}/></button></div>
    <div className="profile"><Avatar initials={initials(name)} tone="blue"/><span><b>{name}</b><small>{summary?.role?summary.role.charAt(0).toUpperCase()+summary.role.slice(1):"Workspace member"}</small></span><MoreHorizontal size={18}/></div>
   </div>
  </aside>
  <section className="main-panel">
   <header className="topbar"><div className="breadcrumbs">{workspace} <span>/</span> <b>Overview</b></div><div className="top-actions"><button className="search" disabled title="Global search is coming soon"><Search size={15}/><span>Search anything...</span><kbd>⌘ K</kbd></button><button className="icon-button" disabled title="Notifications are coming soon"><Bell size={17}/><i/></button><Avatar initials={initials(name)} tone="blue"/></div></header>
   <div className="content">
    <div className="welcome-row"><div><div className="eyebrow">YOUR BUSINESS AT A GLANCE</div><h1>Welcome back, {name.split(/\\s+/)[0]} <span>✦</span></h1><p>Live activity and performance across your workspace.</p></div><div className="welcome-actions"><button className="button-secondary" disabled title="Date filtering is coming soon"><CalendarDays size={15}/> All time <ChevronDown size={14}/></button><button className="button-primary" disabled title="Quick create is coming soon"><Plus size={16}/> Create new</button></div></div>
    {error&&<div className="demo-notice" role="alert">{error}</div>}
    <div className="metric-grid">{cards.map(card=>{const Icon=card.icon;return <article className="metric-card" key={card.label}><div className="metric-top"><span>{card.label}</span><span className={`metric-icon ${card.tone}`}><Icon size={17}/></span></div><div className="metric-value">{card.value}</div><div className="metric-foot"><span>{card.note}</span></div></article>;})}</div>
    <div className="dashboard-grid">
     <article className="panel revenue-panel"><div className="panel-heading"><div><h2>Revenue overview</h2><p>Current pipeline and won revenue</p></div><button className="select-button" disabled title="Date filters are coming soon">All time <ChevronDown size={13}/></button></div><div className="revenue-summary"><strong>{loading?"—":formatMoney(m.won_revenue,currency)}</strong><span className="positive">{amount(m.open_deals)} open deals</span><small>Won revenue recorded in this workspace</small></div><div className="revenue-kpis"><div><span>Open pipeline value</span><b>{loading?"—":formatMoney(m.open_deal_value,currency)}</b></div><div><span>Open tasks</span><b>{loading?"—":amount(m.open_tasks).toLocaleString("en-IN")}</b></div><div><span>Activities logged</span><b>{loading?"—":amount(m.activities).toLocaleString("en-IN")}</b></div></div></article>
     <article className="panel source-panel"><div className="panel-heading"><div><h2>Lead sources</h2><p>Distribution of recorded lead sources</p></div><button className="more-button" disabled title="More actions are coming soon"><MoreHorizontal size={19}/></button></div><div className="source-total"><b>{loading?"—":amount(m.leads).toLocaleString("en-IN")}</b><small>Total leads</small></div><div className="legend">{loading?<p>Loading sources…</p>:summary?.leadSources.length?summary.leadSources.map(source=><div className="source-row" key={source.name}><span>{source.name}</span><b>{source.percent}%</b><div className="source-bar"><i style={{width:`${source.percent}%`}}/></div></div>):<p>No lead source data yet.</p>}</div></article>
    </div>
    <div className="bottom-grid">
     <article className="panel deals-panel"><div className="panel-heading"><div><h2>Recent deals</h2><p>Latest opportunities in your pipeline</p></div><a className="text-link" href="/app/deals">View all <ArrowUpRight size={14}/></a></div><div className="table-wrap"><table><thead><tr><th>DEAL NAME</th><th>COMPANY</th><th>VALUE</th><th>STAGE</th></tr></thead><tbody>{loading?<tr><td colSpan={4}>Loading deals…</td></tr>:summary?.recentDeals.length?summary.recentDeals.map(deal=><tr key={deal.id}><td><b>{deal.title}</b><small>{new Date(deal.created_at).toLocaleDateString()}</small></td><td>{deal.company?.name??"—"}</td><td className="deal-value">{formatMoney(deal.value,deal.currency||currency)}</td><td><span className="stage stage-blue">{deal.stage?.name??deal.status}</span></td></tr>):<tr><td colSpan={4}>No deals recorded yet.</td></tr>}</tbody></table></div></article>
     <article className="panel activity-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>Latest customer interactions</p></div><button className="more-button" disabled title="More actions are coming soon"><MoreHorizontal size={19}/></button></div><div className="activity-list">{loading?<p>Loading activity…</p>:summary?.recentActivities.length?summary.recentActivities.map(item=><div className="activity-item" key={item.id}><Avatar initials={item.type.slice(0,2)} tone="violet"/><div><p><b>{item.subject}</b>{item.contact? ` · ${item.contact.first_name} ${item.contact.last_name??""}`:item.deal?` · ${item.deal.title}`:""}</p><small>{item.type} · {new Date(item.occurred_at).toLocaleString()}</small></div></div>):<p>No activities recorded yet.</p>}</div><a className="activity-all" href="/app/activities">View activity log <ArrowUpRight size={13}/></a></article>
    </div>
    <footer>© 2026 SINC CRM <span>Built for better business relationships.</span><span className="footer-right">Privacy · Terms · Status</span></footer>
   </div>
  </section>
 </main>;
}
