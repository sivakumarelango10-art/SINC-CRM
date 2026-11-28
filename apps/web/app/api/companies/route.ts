import { NextRequest, NextResponse } from "next/server";
import { createCompanySchema } from "@sinc/validation";
import { computeTotalPages, parsePaginationParams, sanitizeSearchTerm } from "@/lib/http/pagination";
import { mapDatabaseConstraintResponse, parseJsonBody, requireApiWorkspace } from "@/lib/http/api-handler";
import { getSafeErrorMessage } from "@/lib/http/errors";

const COMPANY_SELECT = "id,name,domain,industry,website,phone,email,description,status,created_at";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiWorkspace("companies.view", { request, key: "companies.list", mode: "read" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId } = auth.context;

    const pagination = parsePaginationParams(request.nextUrl.searchParams);
    if (!pagination.success) {
      return NextResponse.json({ error: "Invalid pagination parameters" }, { status: 400 });
    }
    const { page, limit, search: rawSearch = "" } = pagination.data;
    const search = sanitizeSearchTerm(rawSearch);

    let query = supabase
      .from("companies")
      .select(COMPANY_SELECT, { count: "exact" })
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
    const auth = await requireApiWorkspace("companies.manage", { request, key: "companies.create", mode: "write" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId } = auth.context;

    const parsedBody = await parseJsonBody(request, createCompanySchema, "Invalid company details");
    if (!parsedBody.ok) return parsedBody.response;
    const input = parsedBody.data;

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
      .select(COMPANY_SELECT)
      .single();
    if (error) {
      const mapped = mapDatabaseConstraintResponse(error);
      if (mapped) return mapped;
      throw error;
    }
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("companies.create failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to create company" }, { status: 500 });
  }
}
