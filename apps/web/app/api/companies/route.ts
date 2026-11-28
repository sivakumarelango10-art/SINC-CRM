import { NextRequest, NextResponse } from "next/server";
import { hasPermission, type Role } from "@sinc/permissions";
import { createCompanySchema } from "@sinc/validation";
import { getWorkspaceContext } from "@/lib/auth/get-workspace-context";
import { computeTotalPages, parsePaginationParams, sanitizeSearchTerm } from "@/lib/http/pagination";
import { getSafeErrorMessage } from "@/lib/http/errors";

export async function GET(request: NextRequest) {
  try {
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role } = context;
    if (!hasPermission(role as Role, "companies.view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const pagination = parsePaginationParams(request.nextUrl.searchParams);
    if (!pagination.success) {
      return NextResponse.json({ error: "Invalid pagination parameters" }, { status: 400 });
    }
    const { page, limit, search: rawSearch = "" } = pagination.data;
    const search = sanitizeSearchTerm(rawSearch);

    let query = supabase
      .from("companies")
      .select("id,name,domain,industry,website,phone,email,description,status,created_at", { count: "exact" })
      .eq("organization_id", organizationId)
      .eq("status", "ACTIVE")
      .order("created_at", { ascending: false });

    if (search) query = query.ilike("name", `%${search}%`);
    const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
    if (error) throw error;
    const total = count ?? 0;
    return NextResponse.json({ data: data ?? [], page, limit, total, totalPages: computeTotalPages(total, limit) });
  } catch (error) {
    console.error("companies.list failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to load companies" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role } = context;
    if (!hasPermission(role as Role, "companies.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }
    const parsed = createCompanySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid company details", issues: parsed.error.flatten() }, { status: 400 });
    }
    const input = parsed.data;
    const { data, error } = await supabase
      .from("companies")
      .insert({
        organization_id: organizationId,
        name: input.name,
        domain: input.domain || null,
        industry: input.industry || null,
        website: input.website || null,
        phone: input.phone || null,
        email: input.email || null,
        description: input.description || null,
      })
      .select("id,name,domain,industry,website,phone,email,description,status,created_at")
      .single();
    if (error) throw error;
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("companies.create failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to create company" }, { status: 500 });
  }
}
