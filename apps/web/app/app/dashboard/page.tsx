import { CRMOverview } from "@/components/crm-overview";
import { requireWorkspace } from "@/lib/auth/require-workspace";

export default async function DashboardPage() {
  const { workspaceName, userName, role, currency } = await requireWorkspace();
  return (
    <CRMOverview
      initialWorkspaceName={workspaceName}
      initialUserName={userName}
      initialRole={role}
      initialCurrency={currency}
    />
  );
}
