import { redirect } from "next/navigation";
import { hasPermission, type Role } from "@sinc/permissions";
import { requireWorkspace } from "@/lib/auth/require-workspace";
import { CrmShell } from "@/components/crm-shell";
import { TasksClient } from "@/components/tasks/tasks-client";

export default async function TasksPage() {
  const { workspaceName, userName, role } = await requireWorkspace();
  const typedRole = role as Role;
  if (!hasPermission(typedRole, "tasks.view")) redirect("/app/dashboard");

  return (
    <CrmShell activeSection="Tasks" workspaceName={workspaceName} userName={userName} role={role}>
      <TasksClient canManage={hasPermission(typedRole, "tasks.manage")} />
    </CrmShell>
  );
}
