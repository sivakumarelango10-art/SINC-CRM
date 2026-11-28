import {CRMOverview} from "@/components/crm-overview";
import {requireWorkspace} from "@/lib/auth/require-workspace";
export default async function HomePage(){await requireWorkspace();return <CRMOverview/>;}
