import { NextRequest, NextResponse } from "next/server";
import { hasPermission, type Role } from "@sinc/permissions";
import { createActivitySchema } from "@sinc/validation";
import { computeTotalPages, parsePaginationParams, sanitizeSearchTerm } from "@/lib/http/pagination";
import { mapDatabaseConstraintResponse, parseJsonBody, requireApiWorkspace } from "@/lib/http/api-handler";
import { getSafeErrorMessage } from "@/lib/http/errors";

const ACTIVITY_TYPES = ["NOTE", "EMAIL", "CALL", "MEETING", "SMS", "WHATSAPP", "SYSTEM"] as const;
const ACTIVITY_SELECT_BASE =
  "id,type,subject,body,occurred_at,contact_id,deal_id,contact:contacts(first_name,last_name)";
const ACTIVITY_SELECT_WITH_DEAL = `${ACTIVITY_SELECT_BASE},deal:deals(title)`;

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiWorkspace("activities.view", { request, key: "activities.list", mode: "read" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId, role } = auth.context;
    const selectFields = hasPermission(role as Role, "deals.view")
      ? ACTIVITY_SELECT_WITH_DEAL
      : ACTIVITY_SELECT_BASE;

    const pagination = parsePaginationParams(request.nextUrl.searchParams);
    if (!pagination.success) {
      return NextResponse.json({ error: "Invalid pagination parameters" }, { status: 400 });
    }
    const { page, limit, search: rawSearch = "" } = pagination.data;
    const search = sanitizeSearchTerm(rawSearch);

    let query = supabase
      .from("activities")
      .select(selectFields, { count: "exact" })
      .eq("organization_id", organizationId)
      .order("occurred_at", { ascending: false });

    const type = request.nextUrl.searchParams.get("type");
    if (type) {
      if (!ACTIVITY_TYPES.includes(type as (typeof ACTIVITY_TYPES)[number])) {
        return NextResponse.json({ error: "Invalid activity type" }, { status: 400 });
      }
      query = query.eq("type", type);
    }
    if (search) query = query.ilike("subject", `%${search}%`);

    const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
    if (error) throw error;
    const total = count ?? 0;
    return NextResponse.json({ data: data ?? [], page, limit, total, totalPages: computeTotalPages(total, limit) });
  } catch (error) {
    console.error("activities.list failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to load activities" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiWorkspace("activities.create", { request, key: "activities.create", mode: "write" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId, role, profile } = auth.context;

    const parsedBody = await parseJsonBody(request, createActivitySchema, "Invalid activity details");
    if (!parsedBody.ok) return parsedBody.response;
    const input = parsedBody.data;

    if (input.contactId && !hasPermission(role as Role, "contacts.view")) {
      return NextResponse.json({ error: "Contact access is not permitted" }, { status: 403 });
    }
    if (input.dealId && !hasPermission(role as Role, "deals.view")) {
      return NextResponse.json({ error: "Deal access is not permitted" }, { status: 403 });
    }

    const selectFields = hasPermission(role as Role, "deals.view")
      ? ACTIVITY_SELECT_WITH_DEAL
      : ACTIVITY_SELECT_BASE;

    const { data, error } = await supabase
      .from("activities")
      .insert({
        organization_id: organizationId,
        actor_id: profile.id,
        type: input.type,
        subject: input.subject,
        body: input.body || null,
        contact_id: input.contactId ?? null,
        deal_id: input.dealId ?? null,
        occurred_at: input.occurredAt?.toISOString() ?? new Date().toISOString(),
      })
      .select(selectFields)
      .single();
    if (error) {
      const mapped = mapDatabaseConstraintResponse(
        error,
        "The linked contact or deal is not available in this workspace"
      );
      if (mapped) return mapped;
      throw error;
    }
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("activities.create failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to create activity" }, { status: 500 });
  }
}
