import {requireWorkspace} from "@/lib/auth/require-workspace";
import {hasPermission,type Role} from "@sinc/permissions";
import {LeadsClient} from "@/components/leads/leads-client";
export default async function LeadsPage(){const {role}=await requireWorkspace();return <LeadsClient canCreate={hasPermission(role as Role,"leads.create")}/>;}
