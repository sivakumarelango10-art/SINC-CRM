import { CRMOverview } from "@/components/crm-overview";
import { requireUser } from "@/lib/auth/require-user";

export default async function DashboardPage() {
  await requireUser();
  return <CRMOverview />;
}
