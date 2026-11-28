import {requireWorkspace} from "@/lib/auth/require-workspace";
import {hasPermission,type Role} from "@sinc/permissions";
import {DealsClient} from "@/components/deals/deals-client";
export default async function DealsPage(){const {role}=await requireWorkspace();return <DealsClient canCreate={hasPermission(role as Role,"deals.create")}/>;}
