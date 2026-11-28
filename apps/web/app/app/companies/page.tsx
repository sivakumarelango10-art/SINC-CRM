import {redirect} from "next/navigation";
import {requireWorkspace} from "@/lib/auth/require-workspace";
import {hasPermission,type Role} from "@sinc/permissions";
import {CompaniesClient} from "@/components/companies/companies-client";
export default async function CompaniesPage(){const {role}=await requireWorkspace();if(!hasPermission(role as Role,"companies.view"))redirect("/app/dashboard");return <CompaniesClient canCreate={hasPermission(role as Role,"companies.manage")}/>;}
