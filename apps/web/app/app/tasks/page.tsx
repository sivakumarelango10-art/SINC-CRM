import {redirect} from "next/navigation";
import {requireWorkspace} from "@/lib/auth/require-workspace";
import {hasPermission,type Role} from "@sinc/permissions";
import {TasksClient} from "@/components/tasks/tasks-client";
export default async function TasksPage(){const {role}=await requireWorkspace();if(!hasPermission(role as Role,"tasks.view"))redirect("/app/dashboard");return <TasksClient canManage={hasPermission(role as Role,"tasks.manage")}/>;}
