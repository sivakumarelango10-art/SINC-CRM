import { redirect } from "next/navigation";
import { hasPermission, type Role } from "@sinc/permissions";
import { requireWorkspace } from "@/lib/auth/require-workspace";
import { CrmShell } from "@/components/crm-shell";
import { ContactsClient } from "@/components/contacts/contacts-client";

export default async function ContactsPage() {
  const { workspaceName, userName, role } = await requireWorkspace();
  const typedRole = role as Role;
  if (!hasPermission(typedRole, "contacts.view")) redirect("/app/dashboard");

  return (
    <CrmShell activeSection="Contacts" workspaceName={workspaceName} userName={userName} role={role}>
      <ContactsClient
        canCreate={hasPermission(typedRole, "contacts.create")}
        canViewCompanies={hasPermission(typedRole, "companies.view")}
      />
    </CrmShell>
  );
}
