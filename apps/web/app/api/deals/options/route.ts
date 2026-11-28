import { NextResponse } from "next/server";
import { hasPermission, type Role } from "@sinc/permissions";
import { getWorkspaceContext } from "@/lib/auth/get-workspace-context";
import { getSafeErrorMessage } from "@/lib/http/errors";

export async function GET() {
  try {
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role } = context;
    const typedRole = role as Role;
    if (!hasPermission(typedRole, "deals.view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const canViewCompanies = hasPermission(typedRole, "companies.view");

    const [pipelinesResult, companiesResult] = await Promise.all([
      supabase
        .from("pipelines")
        .select("id,name,is_default,stages:pipeline_stages(id,name,position,probability,color)")
        .eq("organization_id", organizationId)
        .order("is_default", { ascending: false })
        .order("name")
        .order("position", { referencedTable: "pipeline_stages", ascending: true }),
      canViewCompanies
        ? supabase
            .from("companies")
            .select("id,name")
            .eq("organization_id", organizationId)
            .eq("status", "ACTIVE")
            .order("name")
            .limit(100)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (pipelinesResult.error) throw pipelinesResult.error;
    if (companiesResult.error) throw companiesResult.error;

    return NextResponse.json({
      data: pipelinesResult.data ?? [],
      companies: companiesResult.data ?? [],
    });
  } catch (error) {
    console.error("deals.options failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to load deal options" }, { status: 500 });
  }
}
