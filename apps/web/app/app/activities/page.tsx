import { redirect } from "next/navigation";
import { hasPermission, type Role } from "@sinc/permissions";
import { requireWorkspace } from "@/lib/auth/require-workspace";
import { CrmShell } from "@/components/crm-shell";
import { ActivitiesClient } from "@/components/activities/activities-client";

export default async function ActivitiesPage() {
  const { workspaceName, userName, role } = await requireWorkspace();
  const typedRole = role as Role;
  if (!hasPermission(typedRole, "activities.view")) redirect("/app/dashboard");

  return (
    <CrmShell activeSection="Activities" workspaceName={workspaceName} userName={userName} role={role}>
      <ActivitiesClient canCreate={hasPermission(typedRole, "activities.create")} />
    </CrmShell>
  );
}
