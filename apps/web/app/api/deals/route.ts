import { NextRequest, NextResponse } from "next/server";
import { hasPermission, type Role } from "@sinc/permissions";
import { createDealSchema } from "@sinc/validation";
import { getWorkspaceContext } from "@/lib/auth/get-workspace-context";
import { computeTotalPages, parsePaginationParams, sanitizeSearchTerm } from "@/lib/http/pagination";
import { getSafeErrorMessage } from "@/lib/http/errors";

const dealStatuses = ["OPEN", "WON", "LOST"] as const;

export async function GET(request: NextRequest) {
  try {
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role } = context;
    if (!hasPermission(role as Role, "deals.view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const pagination = parsePaginationParams(request.nextUrl.searchParams);
    if (!pagination.success) {
      return NextResponse.json({ error: "Invalid pagination parameters" }, { status: 400 });
    }
    const { page, limit, search: rawSearch = "" } = pagination.data;
    const search = sanitizeSearchTerm(rawSearch);

    let query = supabase
      .from("deals")
      .select(
        "id,title,value,currency,status,expected_close,created_at,pipeline:pipelines(name),stage:pipeline_stages(name,probability,color),company:companies(name)",
        { count: "exact" }
      )
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false });

    const status = request.nextUrl.searchParams.get("status");
    if (status) {
      if (!dealStatuses.includes(status as (typeof dealStatuses)[number])) {
        return NextResponse.json({ error: "Invalid deal status" }, { status: 400 });
      }
      query = query.eq("status", status);
    }
    if (search) query = query.ilike("title", `%${search}%`);

    const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
    if (error) throw error;
    const total = count ?? 0;
    return NextResponse.json({ data: data ?? [], page, limit, total, totalPages: computeTotalPages(total, limit) });
  } catch (error) {
    console.error("deals.list failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to load deals" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role, profile } = context;
    if (!hasPermission(role as Role, "deals.create")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }
    const parsed = createDealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid deal details", issues: parsed.error.flatten() }, { status: 400 });
    }

    const { data: organization, error: orgError } = await supabase
      .from("organizations")
      .select("currency")
      .eq("id", organizationId)
      .single();
    if (orgError || !organization) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }

    const input = parsed.data;
    const { data, error } = await supabase
      .from("deals")
      .insert({
        organization_id: organizationId,
        pipeline_id: input.pipelineId,
        stage_id: input.stageId,
        title: input.title,
        value: input.value,
        currency: organization.currency || "INR",
        company_id: input.companyId ?? null,
        lead_id: input.leadId ?? null,
        expected_close: input.expectedClose?.toISOString() ?? null,
        owner_id: profile.id,
      })
      .select(
        "id,title,value,currency,status,expected_close,created_at,pipeline:pipelines(name),stage:pipeline_stages(name,probability,color),company:companies(name)"
      )
      .single();
    if (error) {
      if (error.code === "23514" || error.code === "23503") {
        return NextResponse.json(
          { error: "The selected pipeline, stage, company, or lead is not available in this workspace" },
          { status: 400 }
        );
      }
      throw error;
    }
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("deals.create failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to create deal" }, { status: 500 });
  }
}
