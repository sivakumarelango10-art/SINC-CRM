import {requireWorkspace} from "@/lib/auth/require-workspace";
import {hasPermission,type Role} from "@sinc/permissions";
import {TasksClient} from "@/components/tasks/tasks-client";
export default async function TasksPage(){const {role}=await requireWorkspace();return <TasksClient canManage={hasPermission(role as Role,"tasks.manage")}/>;}
