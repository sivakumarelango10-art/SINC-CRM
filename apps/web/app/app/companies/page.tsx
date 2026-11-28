import {requireWorkspace} from "@/lib/auth/require-workspace";
import {hasPermission,type Role} from "@sinc/permissions";
import {CompaniesClient} from "@/components/companies/companies-client";
export default async function CompaniesPage(){const {role}=await requireWorkspace();return <CompaniesClient canCreate={hasPermission(role as Role,"companies.manage")}/>;}
