import {requireWorkspace} from "@/lib/auth/require-workspace";
import {CompaniesClient} from "@/components/companies/companies-client";
export default async function CompaniesPage(){await requireWorkspace();return <CompaniesClient/>;}
