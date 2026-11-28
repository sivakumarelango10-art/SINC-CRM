import { redirect } from "next/navigation";
import { hasPermission, type Role } from "@sinc/permissions";
import { requireWorkspace } from "@/lib/auth/require-workspace";
import { CrmShell } from "@/components/crm-shell";
import { CompaniesClient } from "@/components/companies/companies-client";

export default async function CompaniesPage() {
  const { workspaceName, userName, role } = await requireWorkspace();
  const typedRole = role as Role;
  if (!hasPermission(typedRole, "companies.view")) redirect("/app/dashboard");

  return (
    <CrmShell activeSection="Companies" workspaceName={workspaceName} userName={userName} role={role}>
      <CompaniesClient canCreate={hasPermission(typedRole, "companies.manage")} />
    </CrmShell>
  );
}
