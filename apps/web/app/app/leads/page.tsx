import {requireWorkspace} from "@/lib/auth/require-workspace";
import {LeadsClient} from "@/components/leads/leads-client";
export default async function LeadsPage(){await requireWorkspace();return <LeadsClient/>;}
