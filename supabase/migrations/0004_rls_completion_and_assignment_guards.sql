-- Close remaining direct-write paths and prevent foreign-member assignment.
drop policy if exists pipeline_stages_tenant_policy on public.pipeline_stages;
create policy pipeline_stages_read on public.pipeline_stages for select to authenticated
 using(exists(select 1 from public.pipelines p where p.id=pipeline_id and public.is_org_member(p.organization_id)));
create policy pipeline_stages_manage on public.pipeline_stages for all to authenticated
 using(exists(select 1 from public.pipelines p where p.id=pipeline_id and public.has_org_role(p.organization_id,array['owner','admin','manager'])))
 with check(exists(select 1 from public.pipelines p where p.id=pipeline_id and public.has_org_role(p.organization_id,array['owner','admin','manager'])));

drop policy if exists invoice_items_tenant_policy on public.invoice_items;
create policy invoice_items_read on public.invoice_items for select to authenticated
 using(exists(select 1 from public.invoices i where i.id=invoice_id and public.has_org_role(i.organization_id,array['owner','admin','finance'])));
create policy invoice_items_manage on public.invoice_items for all to authenticated
 using(exists(select 1 from public.invoices i where i.id=invoice_id and public.has_org_role(i.organization_id,array['owner','admin','finance'])))
 with check(exists(select 1 from public.invoices i where i.id=invoice_id and public.has_org_role(i.organization_id,array['owner','admin','finance'])));

drop policy if exists audit_logs_member_read on public.audit_logs;
create policy audit_logs_admin_read on public.audit_logs for select to authenticated
 using(public.has_org_role(organization_id,array['owner','admin']));

create or replace function public.assert_assigned_users_are_members()
returns trigger language plpgsql security definer set search_path=public,auth as $$
declare
  target_user uuid;
begin
  if tg_table_name='contacts' then
    target_user := new.owner_id;
  elsif tg_table_name='leads' then
    target_user := new.owner_id;
  elsif tg_table_name='deals' then
    target_user := new.owner_id;
  elsif tg_table_name='tasks' then
    if new.created_by_id is null or not exists(
      select 1 from public.users u join public.organization_members m on m.user_id=u.id
      where u.id=new.created_by_id and u.auth_user_id=auth.uid()
        and m.organization_id=new.organization_id and m.status='ACTIVE'
    ) then
      raise exception 'Task creator must be the authenticated active workspace member' using errcode='23514';
    end if;
    target_user := new.assigned_to_id;
  elsif tg_table_name='notes' then
    if not exists(
      select 1 from public.users u join public.organization_members m on m.user_id=u.id
      where u.id=new.author_id and u.auth_user_id=auth.uid()
        and m.organization_id=new.organization_id and m.status='ACTIVE'
    ) then
      raise exception 'Note author must be the authenticated active workspace member' using errcode='23514';
    end if;
    return new;
  else
    return new;
  end if;

  if target_user is not null and not exists(
    select 1 from public.organization_members m
    where m.user_id=target_user and m.organization_id=new.organization_id and m.status='ACTIVE'
  ) then
    raise exception 'Assigned owner must be an active member of this workspace' using errcode='23514';
  end if;
  return new;
end;
$$;

create trigger contacts_owner_membership_check before insert or update of owner_id,organization_id on public.contacts
 for each row execute function public.assert_assigned_users_are_members();
create trigger leads_owner_membership_check before insert or update of owner_id,organization_id on public.leads
 for each row execute function public.assert_assigned_users_are_members();
create trigger deals_owner_membership_check before insert or update of owner_id,organization_id on public.deals
 for each row execute function public.assert_assigned_users_are_members();
create trigger tasks_assignee_membership_check before insert or update of assigned_to_id,created_by_id,organization_id on public.tasks
 for each row execute function public.assert_assigned_users_are_members();
create trigger notes_author_membership_check before insert or update of author_id,organization_id on public.notes
 for each row execute function public.assert_assigned_users_are_members();
revoke all on function public.assert_assigned_users_are_members() from public,anon,authenticated;
