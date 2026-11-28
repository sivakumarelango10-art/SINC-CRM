import { NextRequest, NextResponse } from "next/server";
import { createContactSchema } from "@sinc/validation";
import { computeTotalPages, parsePaginationParams, sanitizeSearchTerm } from "@/lib/http/pagination";
import { mapDatabaseConstraintResponse, parseJsonBody, requireApiWorkspace } from "@/lib/http/api-handler";
import { getSafeErrorMessage } from "@/lib/http/errors";

const CONTACT_SELECT =
  "id,first_name,last_name,email,phone,job_title,source,status,company_id,company:companies(id,name),created_at";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiWorkspace("contacts.view", { request, key: "contacts.list", mode: "read" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId } = auth.context;

    const pagination = parsePaginationParams(request.nextUrl.searchParams);
    if (!pagination.success) {
      return NextResponse.json({ error: "Invalid pagination parameters" }, { status: 400 });
    }
    const { page, limit, search: rawSearch = "" } = pagination.data;
    const search = sanitizeSearchTerm(rawSearch);

    let query = supabase
      .from("contacts")
      .select(CONTACT_SELECT, { count: "exact" })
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
    const auth = await requireApiWorkspace("contacts.create", { request, key: "contacts.create", mode: "write" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId, profile } = auth.context;

    const parsedBody = await parseJsonBody(request, createContactSchema, "Invalid contact details");
    if (!parsedBody.ok) return parsedBody.response;
    const input = parsedBody.data;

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
      .select(CONTACT_SELECT)
      .single();
    if (error) {
      const mapped = mapDatabaseConstraintResponse(error, "Company not found in this workspace");
      if (mapped) return mapped;
      throw error;
    }
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("contacts.create failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to create contact" }, { status: 500 });
  }
}
