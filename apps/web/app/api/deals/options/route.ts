import { NextResponse } from "next/server";
import { hasPermission, type Role } from "@sinc/permissions";
import { requireApiWorkspace } from "@/lib/http/api-handler";
import { getSafeErrorMessage } from "@/lib/http/errors";

export async function GET() {
  try {
    const auth = await requireApiWorkspace("deals.view", { key: "deals.options", mode: "read" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId, role } = auth.context;
    const canViewCompanies = hasPermission(role as Role, "companies.view");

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
