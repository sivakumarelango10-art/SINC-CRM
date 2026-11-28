import {redirect} from "next/navigation";
import {requireWorkspace} from "@/lib/auth/require-workspace";
import {hasPermission,type Role} from "@sinc/permissions";
import {DealsClient} from "@/components/deals/deals-client";
export default async function DealsPage(){const {role}=await requireWorkspace();if(!hasPermission(role as Role,"deals.view"))redirect("/app/dashboard");return <DealsClient canCreate={hasPermission(role as Role,"deals.create")}/>;}
