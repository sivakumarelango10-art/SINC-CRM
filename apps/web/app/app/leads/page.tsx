import { redirect } from "next/navigation";
import { hasPermission, type Role } from "@sinc/permissions";
import { requireWorkspace } from "@/lib/auth/require-workspace";
import { CrmShell } from "@/components/crm-shell";
import { LeadsClient } from "@/components/leads/leads-client";

export default async function LeadsPage() {
  const { workspaceName, userName, role, currency } = await requireWorkspace();
  const typedRole = role as Role;
  if (!hasPermission(typedRole, "leads.view")) redirect("/app/dashboard");

  return (
    <CrmShell activeSection="Leads" workspaceName={workspaceName} userName={userName} role={role}>
      <LeadsClient canCreate={hasPermission(typedRole, "leads.create")} currency={currency} />
    </CrmShell>
  );
}
