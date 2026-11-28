-- Final first-pass tenant-reference checks and profile column restrictions.
-- Apply after 0004_rls_completion_and_assignment_guards.sql.

-- Authenticated users may edit only their own profile presentation fields.
revoke update on public.users from authenticated;
grant update(full_name,avatar_url,timezone,updated_at) on public.users to authenticated;

create or replace function public.assert_activity_tenant_refs()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.actor_id is not null and not exists(
   select 1 from public.organization_members m
   where m.user_id=new.actor_id and m.organization_id=new.organization_id and m.status='ACTIVE'
 ) then raise exception 'Activity actor must be a member of this workspace' using errcode='23514'; end if;
 if new.contact_id is not null and not exists(
   select 1 from public.contacts c where c.id=new.contact_id and c.organization_id=new.organization_id
 ) then raise exception 'Activity contact must belong to this workspace' using errcode='23514'; end if;
 if new.deal_id is not null and not exists(
   select 1 from public.deals d where d.id=new.deal_id and d.organization_id=new.organization_id
 ) then raise exception 'Activity deal must belong to this workspace' using errcode='23514'; end if;
 return new;
end;
$$;
create trigger activities_tenant_reference_check before insert or update of actor_id,contact_id,deal_id,organization_id on public.activities
 for each row execute function public.assert_activity_tenant_refs();

create or replace function public.assert_note_contact_tenant()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from public.contacts c where c.id=new.contact_id and c.organization_id=new.organization_id) then
  raise exception 'Note contact must belong to this workspace' using errcode='23514';
 end if;
 return new;
end;
$$;
create trigger notes_contact_tenant_check before insert or update of contact_id,organization_id on public.notes
 for each row execute function public.assert_note_contact_tenant();

create or replace function public.assert_ticket_assignee_tenant()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.assigned_to_id is not null and not exists(
  select 1 from public.organization_members m where m.user_id=new.assigned_to_id
  and m.organization_id=new.organization_id and m.status='ACTIVE'
 ) then raise exception 'Ticket assignee must be an active workspace member' using errcode='23514'; end if;
 return new;
end;
$$;
create trigger tickets_assignee_tenant_check before insert or update of assigned_to_id,organization_id on public.tickets
 for each row execute function public.assert_ticket_assignee_tenant();

create or replace function public.assert_invoice_item_product_tenant()
returns trigger language plpgsql security definer set search_path=public as $$
declare invoice_org uuid;
begin
 select organization_id into invoice_org from public.invoices where id=new.invoice_id;
 if invoice_org is null then raise exception 'Invoice does not exist' using errcode='23503'; end if;
 if new.product_id is not null and not exists(
  select 1 from public.products p where p.id=new.product_id and p.organization_id=invoice_org
 ) then raise exception 'Invoice product must belong to the invoice workspace' using errcode='23514'; end if;
 return new;
end;
$$;
create trigger invoice_items_product_tenant_check before insert or update of invoice_id,product_id on public.invoice_items
 for each row execute function public.assert_invoice_item_product_tenant();

revoke all on function public.assert_activity_tenant_refs() from public,anon,authenticated;
revoke all on function public.assert_note_contact_tenant() from public,anon,authenticated;
revoke all on function public.assert_ticket_assignee_tenant() from public,anon,authenticated;
revoke all on function public.assert_invoice_item_product_tenant() from public,anon,authenticated;
