"use client";

import { Activity, ArrowDownRight, ArrowUpRight, Bell, CalendarDays, ChevronDown, CircleHelp, Command, Contact, CreditCard, LayoutDashboard, LifeBuoy, ListTodo, MoreHorizontal, Plus, Search, Settings2, Sparkles, Target, Users, Workflow, Building2, BriefcaseBusiness, TrendingUp } from "lucide-react";

const nav = [
  { label: "Overview", icon: LayoutDashboard, active: true },
  { label: "Contacts", icon: Contact }, { label: "Companies", icon: Building2 },
  { label: "Leads", icon: Target }, { label: "Deals", icon: BriefcaseBusiness },
  { label: "Tasks", icon: ListTodo }, { label: "Calendar", icon: CalendarDays },
  { label: "Activities", icon: Activity }
];
const metrics = [
  { label: "Total contacts", value: "2,840", change: "+12.8%", up: true, note: "vs. last month", icon: Users, tone: "violet" },
  { label: "Qualified leads", value: "384", change: "+8.2%", up: true, note: "vs. last month", icon: Target, tone: "blue" },
  { label: "Open opportunities", value: "₹24.8L", change: "+14.6%", up: true, note: "pipeline value", icon: BriefcaseBusiness, tone: "green" },
  { label: "Won revenue", value: "₹8.42L", change: "-2.4%", up: false, note: "vs. last month", icon: TrendingUp, tone: "amber" }
];
const deals = [
  { name: "Website redesign", company: "Northstar Studio", owner: "AM", value: "₹2,40,000", stage: "Proposal", color: "purple" },
  { name: "Annual software plan", company: "Vertex Labs", owner: "SK", value: "₹1,85,000", stage: "Negotiation", color: "blue" },
  { name: "Brand partnership", company: "Goodwell Co.", owner: "RJ", value: "₹1,20,000", stage: "Qualified", color: "green" },
  { name: "Operations consulting", company: "Meridian Works", owner: "AM", value: "₹96,000", stage: "Proposal", color: "purple" }
];
const activity = [
  { initials: "SK", text: "Sahana moved", strong: "Vertex Labs", tail: "to Negotiation", time: "12 min ago", color: "blue" },
  { initials: "AM", text: "Arjun added a note to", strong: "Northstar Studio", tail: "", time: "48 min ago", color: "violet" },
  { initials: "RJ", text: "Riya created a new lead", strong: "Goodwell Co.", tail: "", time: "2 hours ago", color: "green" }
];
function Avatar({ initials, tone = "violet" }: { initials: string; tone?: string }) {
  return <span className={`avatar avatar-${tone}`}>{initials}</span>;
}
export function CRMOverview() {
  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Command size={19}/></div><span>SINC<span className="brand-light"> CRM</span></span></div>
      <button className="workspace"><div className="workspace-logo">S</div><span><b>SINC Studio</b><small>Demo workspace</small></span><ChevronDown size={15}/></button>
      <div className="nav-label">WORKSPACE</div>
      <nav>{nav.map(({label,icon:Icon,active})=><a key={label} className={active?"nav-item active":"nav-item"} href={label==="Contacts"?"/app/contacts":label==="Companies"?"/app/companies":label==="Leads"?"/app/leads":label==="Deals"?"/app/deals":label==="Tasks"?"/app/tasks":label==="Overview"?"/app/dashboard":"#"}><Icon size={17}/><span>{label}</span>{label==="Tasks"&&<i className="nav-count">4</i>}</a>)}</nav>
      <div className="nav-label section-gap">MANAGE</div>
      <nav><a className="nav-item" href="#"><Workflow size={17}/><span>Automation</span></a><a className="nav-item" href="#"><CreditCard size={17}/><span>Invoices</span></a><a className="nav-item" href="#"><LifeBuoy size={17}/><span>Support</span></a></nav>
      <div className="sidebar-bottom">
        <div className="upgrade"><div className="upgrade-icon"><Sparkles size={16}/></div><b>Unlock more with Pro</b><p>Get advanced insights and unlimited workflows.</p><button>Explore plans <ArrowUpRight size={13}/></button></div>
        <a className="nav-item" href="#"><CircleHelp size={17}/><span>Help & support</span></a><a className="nav-item" href="#"><Settings2 size={17}/><span>Settings</span></a>
        <div className="profile"><Avatar initials="EL" tone="blue"/><span><b>Elango S</b><small>Workspace owner</small></span><MoreHorizontal size={18}/></div>
      </div>
    </aside>
    <section className="main-panel">
      <header className="topbar"><div className="breadcrumbs">Workspace <span>/</span> <b>Overview</b></div><div className="top-actions"><button className="search"><Search size={15}/><span>Search anything...</span><kbd>⌘ K</kbd></button><button className="icon-button"><Bell size={17}/><i/></button><Avatar initials="EL" tone="blue"/></div></header>
      <div className="content">
        <div className="welcome-row"><div><div className="eyebrow">YOUR BUSINESS AT A GLANCE</div><h1>Good afternoon, Elango <span>✦</span></h1><p>Here is what is happening across your workspace today.</p></div><div className="welcome-actions"><button className="button-secondary"><CalendarDays size={15}/> Last 30 days <ChevronDown size={14}/></button><button className="button-primary"><Plus size={16}/> Create new</button></div></div>
        <div className="demo-notice">Preview dashboard · Sample figures shown for design demonstration. Connect your workspace database to display live metrics.</div>
        <div className="metric-grid">{metrics.map(m=>{const Icon=m.icon;return <article className="metric-card" key={m.label}><div className="metric-top"><span>{m.label}</span><span className={`metric-icon ${m.tone}`}><Icon size={17}/></span></div><div className="metric-value">{m.value}</div><div className="metric-foot"><span className={m.up?"positive":"negative"}>{m.up?<ArrowUpRight size={14}/>:<ArrowDownRight size={14}/>} {m.change}</span><span>{m.note}</span></div></article>})}</div>
        <div className="dashboard-grid">
          <article className="panel revenue-panel"><div className="panel-heading"><div><h2>Revenue overview</h2><p>Track your business performance over time</p></div><button className="select-button">This year <ChevronDown size={13}/></button></div><div className="revenue-summary"><strong>₹42,68,400</strong><span className="positive"><ArrowUpRight size={14}/> 18.4%</span><small>vs. previous year</small></div><div className="chart"><div className="chart-y"><span>₹12L</span><span>₹9L</span><span>₹6L</span><span>₹3L</span><span>₹0</span></div><div className="chart-area"><div className="grid-lines"><i/><i/><i/><i/><i/></div><svg viewBox="0 0 680 190" preserveAspectRatio="none" role="img" aria-label="Illustrative revenue trend"><defs><linearGradient id="fillRevenue" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#7568F6" stopOpacity=".22"/><stop offset="100%" stopColor="#7568F6" stopOpacity="0"/></linearGradient></defs><path d="M0 152 C35 145 47 128 82 137 S130 124 164 126 S204 93 246 108 S293 88 328 96 S374 62 410 83 S451 74 492 59 S547 70 574 45 S630 40 680 16 L680 190 L0 190Z" fill="url(#fillRevenue)"/><path d="M0 152 C35 145 47 128 82 137 S130 124 164 126 S204 93 246 108 S293 88 328 96 S374 62 410 83 S451 74 492 59 S547 70 574 45 S630 40 680 16" fill="none" stroke="#7165E8" strokeWidth="2.7" vectorEffect="non-scaling-stroke"/></svg><div className="chart-x">{["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map(m=><span key={m}>{m}</span>)}</div></div></div></article>
          <article className="panel source-panel"><div className="panel-heading"><div><h2>Lead sources</h2><p>Where your leads come from</p></div><button className="more-button"><MoreHorizontal size={19}/></button></div><div className="donut-wrap"><div className="donut"><div><b>384</b><small>Total leads</small></div></div></div><div className="legend">{[{name:"Website",value:"42%",color:"one"},{name:"Referral",value:"28%",color:"two"},{name:"Social media",value:"18%",color:"three"},{name:"Other",value:"12%",color:"four"}].map(x=><div key={x.name}><span><i className={x.color}/>{x.name}</span><b>{x.value}</b></div>)}</div></article>
        </div>
        <div className="bottom-grid">
          <article className="panel deals-panel"><div className="panel-heading"><div><h2>Recent deals</h2><p>Keep an eye on your sales pipeline</p></div><button className="text-link">View all <ArrowUpRight size={14}/></button></div><div className="table-wrap"><table><thead><tr><th>DEAL NAME</th><th>OWNER</th><th>VALUE</th><th>STAGE</th></tr></thead><tbody>{deals.map(d=><tr key={d.name}><td><b>{d.name}</b><small>{d.company}</small></td><td><Avatar initials={d.owner} tone={d.color}/></td><td className="deal-value">{d.value}</td><td><span className={`stage stage-${d.color}`}>{d.stage}</span></td></tr>)}</tbody></table></div></article>
          <article className="panel activity-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>Latest updates from your team</p></div><button className="more-button"><MoreHorizontal size={19}/></button></div><div className="activity-list">{activity.map((a,i)=><div className="activity-item" key={i}><Avatar initials={a.initials} tone={a.color}/><div><p>{a.text} <b>{a.strong}</b> {a.tail}</p><small>{a.time}</small></div></div>)}</div><button className="activity-all">View activity log <ArrowUpRight size={13}/></button></article>
        </div>
        <footer>© 2026 SINC CRM <span>Built for better business relationships.</span><span className="footer-right">Privacy · Terms · Status</span></footer>
      </div>
    </section>
  </main>;
}
