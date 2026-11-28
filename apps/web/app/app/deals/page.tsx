import { redirect } from "next/navigation";
import { hasPermission, type Role } from "@sinc/permissions";
import { requireWorkspace } from "@/lib/auth/require-workspace";
import { CrmShell } from "@/components/crm-shell";
import { DealsClient } from "@/components/deals/deals-client";

export default async function DealsPage() {
  const { workspaceName, userName, role, currency } = await requireWorkspace();
  const typedRole = role as Role;
  if (!hasPermission(typedRole, "deals.view")) redirect("/app/dashboard");

  return (
    <CrmShell activeSection="Deals" workspaceName={workspaceName} userName={userName} role={role}>
      <DealsClient canCreate={hasPermission(typedRole, "deals.create")} currency={currency} />
    </CrmShell>
  );
}
