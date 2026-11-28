import {redirect} from "next/navigation";
import {requireWorkspace} from "@/lib/auth/require-workspace";
import {hasPermission,type Role} from "@sinc/permissions";
import {ActivitiesClient} from "@/components/activities/activities-client";
export default async function ActivitiesPage(){const {role}=await requireWorkspace();if(!hasPermission(role as Role,"activities.view"))redirect("/app/dashboard");return <ActivitiesClient canCreate={hasPermission(role as Role,"activities.create")}/>;}
