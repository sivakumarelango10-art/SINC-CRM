import { NextRequest, NextResponse } from "next/server";
import { createDealSchema } from "@sinc/validation";
import { computeTotalPages, parsePaginationParams, sanitizeSearchTerm } from "@/lib/http/pagination";
import { mapDatabaseConstraintResponse, parseJsonBody, requireApiWorkspace } from "@/lib/http/api-handler";
import { getSafeErrorMessage } from "@/lib/http/errors";

const DEAL_STATUSES = ["OPEN", "WON", "LOST"] as const;
const DEAL_SELECT =
  "id,title,value,currency,status,expected_close,created_at,pipeline:pipelines(name),stage:pipeline_stages(name,probability,color),company:companies(name)";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiWorkspace("deals.view", { request, key: "deals.list", mode: "read" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId } = auth.context;

    const pagination = parsePaginationParams(request.nextUrl.searchParams);
    if (!pagination.success) {
      return NextResponse.json({ error: "Invalid pagination parameters" }, { status: 400 });
    }
    const { page, limit, search: rawSearch = "" } = pagination.data;
    const search = sanitizeSearchTerm(rawSearch);

    let query = supabase
      .from("deals")
      .select(DEAL_SELECT, { count: "exact" })
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false });

    const status = request.nextUrl.searchParams.get("status");
    if (status) {
      if (!DEAL_STATUSES.includes(status as (typeof DEAL_STATUSES)[number])) {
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
    const auth = await requireApiWorkspace("deals.create", { request, key: "deals.create", mode: "write" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId, profile } = auth.context;

    const parsedBody = await parseJsonBody(request, createDealSchema, "Invalid deal details");
    if (!parsedBody.ok) return parsedBody.response;
    const input = parsedBody.data;

    const { data: organization, error: orgError } = await supabase
      .from("organizations")
      .select("currency")
      .eq("id", organizationId)
      .single();
    if (orgError || !organization) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }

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
      .select(DEAL_SELECT)
      .single();
    if (error) {
      const mapped = mapDatabaseConstraintResponse(
        error,
        "The selected pipeline, stage, company, or lead is not available in this workspace"
      );
      if (mapped) return mapped;
      throw error;
    }
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("deals.create failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to create deal" }, { status: 500 });
  }
}
