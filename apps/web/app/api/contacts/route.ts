import { NextRequest, NextResponse } from "next/server";
import { hasPermission, type Role } from "@sinc/permissions";
import { createContactSchema } from "@sinc/validation";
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
    if (!hasPermission(role as Role, "contacts.view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const pagination = parsePaginationParams(request.nextUrl.searchParams);
    if (!pagination.success) {
      return NextResponse.json({ error: "Invalid pagination parameters" }, { status: 400 });
    }
    const { page, limit, search: rawSearch = "" } = pagination.data;
    const search = sanitizeSearchTerm(rawSearch);

    let query = supabase
      .from("contacts")
      .select(
        "id,first_name,last_name,email,phone,job_title,source,status,company_id,company:companies(id,name),created_at",
        { count: "exact" }
      )
      .eq("organization_id", organizationId)
      .eq("status", "ACTIVE")
      .order("created_at", { ascending: false });

    if (search) {
      query = query.or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%,email.ilike.%${search}%`);
    }

    const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
    if (error) throw error;
    const total = count ?? 0;
    return NextResponse.json({ data: data ?? [], page, limit, total, totalPages: computeTotalPages(total, limit) });
  } catch (error) {
    console.error("contacts.list failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to load contacts" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role, profile } = context;
    if (!hasPermission(role as Role, "contacts.create")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }
    const parsed = createContactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid contact details", issues: parsed.error.flatten() }, { status: 400 });
    }
    const input = parsed.data;
    if (input.companyId) {
      const { data: company, error: companyError } = await supabase
        .from("companies")
        .select("id")
        .eq("id", input.companyId)
        .eq("organization_id", organizationId)
        .maybeSingle();
      if (companyError) throw companyError;
      if (!company) {
        return NextResponse.json({ error: "Company not found in this workspace" }, { status: 400 });
      }
    }

    const { data, error } = await supabase
      .from("contacts")
      .insert({
        organization_id: organizationId,
        first_name: input.firstName,
        last_name: input.lastName || null,
        email: input.email || null,
        phone: input.phone || null,
        job_title: input.jobTitle || null,
        source: input.source || null,
        company_id: input.companyId ?? null,
        owner_id: profile.id,
      })
      .select(
        "id,first_name,last_name,email,phone,job_title,source,status,company_id,company:companies(id,name),created_at"
      )
      .single();
    if (error) {
      if (error.code === "23514" || error.code === "23503") {
        return NextResponse.json({ error: "Company not found in this workspace" }, { status: 400 });
      }
      throw error;
    }
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("contacts.create failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to create contact" }, { status: 500 });
  }
}
