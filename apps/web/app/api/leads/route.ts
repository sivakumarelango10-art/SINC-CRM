import { NextRequest, NextResponse } from "next/server";
import { hasPermission, type Role } from "@sinc/permissions";
import { createLeadSchema } from "@sinc/validation";
import { getWorkspaceContext } from "@/lib/auth/get-workspace-context";
import { computeTotalPages, parsePaginationParams, sanitizeSearchTerm } from "@/lib/http/pagination";
import { getSafeErrorMessage } from "@/lib/http/errors";

const leadStatuses = ["NEW", "CONTACTED", "QUALIFIED", "UNQUALIFIED", "CONVERTED"] as const;

export async function GET(request: NextRequest) {
  try {
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role } = context;
    if (!hasPermission(role as Role, "leads.view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const pagination = parsePaginationParams(request.nextUrl.searchParams);
    if (!pagination.success) {
      return NextResponse.json({ error: "Invalid pagination parameters" }, { status: 400 });
    }
    const { page, limit, search: rawSearch = "" } = pagination.data;
    const search = sanitizeSearchTerm(rawSearch);

    let query = supabase
      .from("leads")
      .select("id,name,email,phone,source,status,score,estimated_value,created_at", { count: "exact" })
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false });

    const status = request.nextUrl.searchParams.get("status");
    if (status) {
      if (!leadStatuses.includes(status as (typeof leadStatuses)[number])) {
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
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role, profile } = context;
    if (!hasPermission(role as Role, "leads.create")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }
    const parsed = createLeadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid lead details", issues: parsed.error.flatten() }, { status: 400 });
    }
    const input = parsed.data;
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
      .select("id,name,email,phone,source,status,score,estimated_value,created_at")
      .single();
    if (error) throw error;
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("leads.create failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to create lead" }, { status: 500 });
  }
}
