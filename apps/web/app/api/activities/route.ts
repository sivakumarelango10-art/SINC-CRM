import { NextRequest, NextResponse } from "next/server";
import { hasPermission, type Role } from "@sinc/permissions";
import { createActivitySchema } from "@sinc/validation";
import { getWorkspaceContext } from "@/lib/auth/get-workspace-context";
import { computeTotalPages, parsePaginationParams, sanitizeSearchTerm } from "@/lib/http/pagination";
import { getSafeErrorMessage } from "@/lib/http/errors";

const activityTypes = ["NOTE", "EMAIL", "CALL", "MEETING", "SMS", "WHATSAPP", "SYSTEM"] as const;

export async function GET(request: NextRequest) {
  try {
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role } = context;
    if (!hasPermission(role as Role, "activities.view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const pagination = parsePaginationParams(request.nextUrl.searchParams);
    if (!pagination.success) {
      return NextResponse.json({ error: "Invalid pagination parameters" }, { status: 400 });
    }
    const { page, limit, search: rawSearch = "" } = pagination.data;
    const search = sanitizeSearchTerm(rawSearch);

    let query = supabase
      .from("activities")
      .select(
        "id,type,subject,body,occurred_at,contact_id,deal_id,contact:contacts(first_name,last_name),deal:deals(title)",
        { count: "exact" }
      )
      .eq("organization_id", organizationId)
      .order("occurred_at", { ascending: false });

    const type = request.nextUrl.searchParams.get("type");
    if (type) {
      if (!activityTypes.includes(type as (typeof activityTypes)[number])) {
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
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role, profile } = context;
    if (!hasPermission(role as Role, "activities.create")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }
    const parsed = createActivitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid activity details", issues: parsed.error.flatten() }, { status: 400 });
    }
    const input = parsed.data;
    if (input.contactId && !hasPermission(role as Role, "contacts.view")) {
      return NextResponse.json({ error: "Contact access is not permitted" }, { status: 403 });
    }
    if (input.dealId && !hasPermission(role as Role, "deals.view")) {
      return NextResponse.json({ error: "Deal access is not permitted" }, { status: 403 });
    }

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
      .select(
        "id,type,subject,body,occurred_at,contact_id,deal_id,contact:contacts(first_name,last_name),deal:deals(title)"
      )
      .single();
    if (error) {
      if (error.code === "23514" || error.code === "23503") {
        return NextResponse.json(
          { error: "The linked contact or deal is not available in this workspace" },
          { status: 400 }
        );
      }
      throw error;
    }
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("activities.create failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to create activity" }, { status: 500 });
  }
}
