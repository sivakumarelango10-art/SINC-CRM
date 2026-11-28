import {CRMOverview} from "@/components/crm-overview";
import {requireWorkspace} from "@/lib/auth/require-workspace";
export default async function DashboardPage(){await requireWorkspace();return <CRMOverview/>;}
