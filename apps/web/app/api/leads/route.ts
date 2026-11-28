import { NextRequest, NextResponse } from "next/server";
import { createLeadSchema } from "@sinc/validation";
import { computeTotalPages, parsePaginationParams, sanitizeSearchTerm } from "@/lib/http/pagination";
import { mapDatabaseConstraintResponse, parseJsonBody, requireApiWorkspace } from "@/lib/http/api-handler";
import { getSafeErrorMessage } from "@/lib/http/errors";

const LEAD_STATUSES = ["NEW", "CONTACTED", "QUALIFIED", "UNQUALIFIED", "CONVERTED"] as const;
const LEAD_SELECT = "id,name,email,phone,source,status,score,estimated_value,created_at";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiWorkspace("leads.view", { request, key: "leads.list", mode: "read" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId } = auth.context;

    const pagination = parsePaginationParams(request.nextUrl.searchParams);
    if (!pagination.success) {
      return NextResponse.json({ error: "Invalid pagination parameters" }, { status: 400 });
    }
    const { page, limit, search: rawSearch = "" } = pagination.data;
    const search = sanitizeSearchTerm(rawSearch);

    let query = supabase
      .from("leads")
      .select(LEAD_SELECT, { count: "exact" })
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false });

    const status = request.nextUrl.searchParams.get("status");
    if (status) {
      if (!LEAD_STATUSES.includes(status as (typeof LEAD_STATUSES)[number])) {
        return NextResponse.json({ error: "Invalid lead status" }, { status: 400 });
      }
      query = query.eq("status", status);
    }
    if (search) query = query.ilike("name", `%${search}%`);

    const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
    if (error) throw error;
    const total = count ?? 0;
    return NextResponse.json({ data: data ?? [], page, limit, total, totalPages: computeTotalPages(total, limit) });
  } catch (error) {
    console.error("leads.list failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to load leads" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiWorkspace("leads.create", { request, key: "leads.create", mode: "write" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId, profile } = auth.context;

    const parsedBody = await parseJsonBody(request, createLeadSchema, "Invalid lead details");
    if (!parsedBody.ok) return parsedBody.response;
    const input = parsedBody.data;

    const { data, error } = await supabase
      .from("leads")
      .insert({
        organization_id: organizationId,
        name: input.name,
        email: input.email || null,
        phone: input.phone || null,
        source: input.source || null,
        estimated_value: input.estimatedValue ?? null,
        owner_id: profile.id,
      })
      .select(LEAD_SELECT)
      .single();
    if (error) {
      const mapped = mapDatabaseConstraintResponse(error);
      if (mapped) return mapped;
      throw error;
    }
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("leads.create failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to create lead" }, { status: 500 });
  }
}
