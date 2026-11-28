-- SINC CRM tenant-aware core schema. Apply with Supabase CLI/SQL editor.
create extension if not exists pgcrypto;
create type public.organization_mode as enum ('SAAS','PRIVATE');
create type public.member_status as enum ('INVITED','ACTIVE','SUSPENDED');
create type public.record_status as enum ('ACTIVE','ARCHIVED');
create type public.lead_status as enum ('NEW','CONTACTED','QUALIFIED','UNQUALIFIED','CONVERTED');
create type public.deal_status as enum ('OPEN','WON','LOST');
create type public.task_status as enum ('TODO','IN_PROGRESS','DONE','CANCELLED');
create type public.task_priority as enum ('LOW','MEDIUM','HIGH','URGENT');
create type public.activity_type as enum ('NOTE','EMAIL','CALL','MEETING','SMS','WHATSAPP','SYSTEM');
create type public.ticket_status as enum ('OPEN','IN_PROGRESS','WAITING','RESOLVED','CLOSED');
create type public.ticket_priority as enum ('LOW','NORMAL','HIGH','URGENT');
create type public.workflow_status as enum ('DRAFT','ACTIVE','PAUSED','ARCHIVED');
create type public.invoice_status as enum ('DRAFT','SENT','PARTIALLY_PAID','PAID','OVERDUE','VOID');

create table public.users(id uuid primary key default gen_random_uuid(),auth_user_id uuid not null unique references auth.users(id) on delete cascade,email text not null unique,full_name text not null,avatar_url text,timezone text not null default 'Asia/Kolkata',created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.organizations(id uuid primary key default gen_random_uuid(),name text not null,slug text not null unique,mode public.organization_mode not null default 'SAAS',currency text not null default 'INR',timezone text not null default 'Asia/Kolkata',locale text not null default 'en-IN',logo_url text,settings jsonb not null default '{}'::jsonb,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.organization_members(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,user_id uuid not null references public.users(id) on delete cascade,status public.member_status not null default 'ACTIVE',role text not null default 'member',permissions jsonb not null default '[]'::jsonb,joined_at timestamptz not null default now(),unique(organization_id,user_id));
create index organization_members_user_idx on public.organization_members(user_id,status);
create table public.teams(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,name text not null,description text,created_at timestamptz not null default now(),unique(organization_id,name));
create table public.companies(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,name text not null,domain text,industry text,website text,phone text,email text,address jsonb not null default '{}'::jsonb,description text,status public.record_status not null default 'ACTIVE',custom_data jsonb not null default '{}'::jsonb,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index companies_org_name_idx on public.companies(organization_id,name);
create index companies_org_domain_idx on public.companies(organization_id,domain);
create table public.contacts(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,company_id uuid references public.companies(id) on delete set null,first_name text not null,last_name text,email text,phone text,job_title text,source text,status public.record_status not null default 'ACTIVE',owner_id uuid references public.users(id) on delete set null,address jsonb not null default '{}'::jsonb,custom_data jsonb not null default '{}'::jsonb,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index contacts_org_email_idx on public.contacts(organization_id,email);
create index contacts_org_name_idx on public.contacts(organization_id,last_name,first_name);
create index contacts_org_company_idx on public.contacts(organization_id,company_id);
create table public.leads(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,contact_id uuid references public.contacts(id) on delete set null,name text not null,email text,phone text,source text,status public.lead_status not null default 'NEW',score integer not null default 0 check(score between 0 and 100),owner_id uuid references public.users(id) on delete set null,estimated_value numeric(14,2),converted_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index leads_org_status_idx on public.leads(organization_id,status,created_at);
create index leads_org_owner_idx on public.leads(organization_id,owner_id);
create table public.pipelines(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,name text not null,is_default boolean not null default false,created_at timestamptz not null default now(),unique(organization_id,name));
create table public.pipeline_stages(id uuid primary key default gen_random_uuid(),pipeline_id uuid not null references public.pipelines(id) on delete cascade,name text not null,position integer not null,probability integer not null default 0 check(probability between 0 and 100),color text not null default '#7568E8',unique(pipeline_id,position),unique(pipeline_id,name));
create table public.deals(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,pipeline_id uuid not null references public.pipelines(id),stage_id uuid not null references public.pipeline_stages(id),company_id uuid references public.companies(id) on delete set null,lead_id uuid references public.leads(id) on delete set null,title text not null,value numeric(14,2) not null default 0,currency text not null default 'INR',status public.deal_status not null default 'OPEN',owner_id uuid references public.users(id) on delete set null,expected_close timestamptz,closed_at timestamptz,lost_reason text,custom_data jsonb not null default '{}'::jsonb,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index deals_org_status_idx on public.deals(organization_id,status,expected_close);
create index deals_org_stage_idx on public.deals(organization_id,stage_id);
create table public.tasks(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,title text not null,description text,status public.task_status not null default 'TODO',priority public.task_priority not null default 'MEDIUM',due_at timestamptz,assigned_to_id uuid references public.users(id) on delete set null,created_by_id uuid not null references public.users(id),related_type text,related_id uuid,completed_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index tasks_org_due_idx on public.tasks(organization_id,status,due_at);
create table public.activities(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,actor_id uuid references public.users(id) on delete set null,type public.activity_type not null,subject text not null,body text,contact_id uuid references public.contacts(id) on delete cascade,deal_id uuid references public.deals(id) on delete cascade,metadata jsonb not null default '{}'::jsonb,occurred_at timestamptz not null default now());
create index activities_org_date_idx on public.activities(organization_id,occurred_at);
create table public.notes(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,contact_id uuid not null references public.contacts(id) on delete cascade,author_id uuid not null references public.users(id),content text not null,created_at timestamptz not null default now());
create table public.tags(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,name text not null,color text not null default '#7568E8',unique(organization_id,name));
create table public.custom_fields(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,entity_type text not null,name text not null,field_type text not null,is_required boolean not null default false,options jsonb not null default '[]'::jsonb,position integer not null default 0,unique(organization_id,entity_type,name));
create table public.workflows(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,name text not null,description text,status public.workflow_status not null default 'DRAFT',trigger_config jsonb not null,definition jsonb not null default '{}'::jsonb,version integer not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.workflow_runs(id uuid primary key default gen_random_uuid(),workflow_id uuid not null references public.workflows(id) on delete cascade,status text not null default 'queued',input jsonb not null default '{}'::jsonb,output jsonb not null default '{}'::jsonb,error text,started_at timestamptz,finished_at timestamptz,created_at timestamptz not null default now());
create table public.tickets(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,number integer not null,subject text not null,description text,status public.ticket_status not null default 'OPEN',priority public.ticket_priority not null default 'NORMAL',requester_email text not null,assigned_to_id uuid references public.users(id) on delete set null,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(organization_id,number));
create table public.products(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,name text not null,sku text,description text,unit_price numeric(14,2) not null check(unit_price>=0),currency text not null default 'INR',is_active boolean not null default true,created_at timestamptz not null default now(),unique(organization_id,sku));
create table public.invoices(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,number text not null,status public.invoice_status not null default 'DRAFT',customer_name text not null,customer_email text,currency text not null default 'INR',subtotal numeric(14,2) not null default 0,tax_total numeric(14,2) not null default 0,total numeric(14,2) not null default 0,due_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(organization_id,number));
create table public.invoice_items(id uuid primary key default gen_random_uuid(),invoice_id uuid not null references public.invoices(id) on delete cascade,product_id uuid references public.products(id) on delete set null,description text not null,quantity numeric(12,3) not null check(quantity>0),unit_price numeric(14,2) not null check(unit_price>=0),line_total numeric(14,2) not null check(line_total>=0));
create table public.audit_logs(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,actor_id uuid references public.users(id) on delete set null,action text not null,entity_type text not null,entity_id uuid,metadata jsonb not null default '{}'::jsonb,ip_address inet,created_at timestamptz not null default now());
create index audit_org_date_idx on public.audit_logs(organization_id,created_at);
create table public.notifications(id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,user_id uuid not null references public.users(id) on delete cascade,title text not null,body text,read_at timestamptz,data jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());

create or replace function public.is_org_member(target_org uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.organization_members m join public.users u on u.id=m.user_id where m.organization_id=target_org and u.auth_user_id=auth.uid() and m.status='ACTIVE');
$$;
revoke all on function public.is_org_member(uuid) from public;
grant execute on function public.is_org_member(uuid) to authenticated;

do $$ declare tbl text; begin
 foreach tbl in array array['organization_members','teams','companies','contacts','leads','pipelines','deals','tasks','activities','notes','tags','custom_fields','workflows','tickets','products','invoices','audit_logs','notifications'] loop
  execute format('alter table public.%I enable row level security',tbl);
  execute format('create policy %I on public.%I for all to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id))',tbl||'_tenant_policy',tbl);
 end loop;
end $$;
alter table public.users enable row level security;
create policy users_self_read on public.users for select to authenticated using(auth_user_id=auth.uid());
create policy users_self_update on public.users for update to authenticated using(auth_user_id=auth.uid()) with check(auth_user_id=auth.uid());
alter table public.organizations enable row level security;
create policy organizations_member_read on public.organizations for select to authenticated using(public.is_org_member(id));
-- SECURITY TODO: replace this permissive bootstrap insert with a transactional onboarding RPC before public signup is enabled.
create policy organizations_bootstrap_insert on public.organizations for insert to authenticated with check(true);
alter table public.pipeline_stages enable row level security;
create policy pipeline_stages_tenant_policy on public.pipeline_stages for all to authenticated using(exists(select 1 from public.pipelines p where p.id=pipeline_id and public.is_org_member(p.organization_id))) with check(exists(select 1 from public.pipelines p where p.id=pipeline_id and public.is_org_member(p.organization_id)));
alter table public.workflow_runs enable row level security;
create policy workflow_runs_tenant_policy on public.workflow_runs for all to authenticated using(exists(select 1 from public.workflows w where w.id=workflow_id and public.is_org_member(w.organization_id))) with check(exists(select 1 from public.workflows w where w.id=workflow_id and public.is_org_member(w.organization_id)));
alter table public.invoice_items enable row level security;
create policy invoice_items_tenant_policy on public.invoice_items for all to authenticated using(exists(select 1 from public.invoices i where i.id=invoice_id and public.is_org_member(i.organization_id))) with check(exists(select 1 from public.invoices i where i.id=invoice_id and public.is_org_member(i.organization_id)));
revoke all on all tables in schema public from anon;
grant select,insert,update,delete on all tables in schema public to authenticated;
