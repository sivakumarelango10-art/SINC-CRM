import { NextRequest, NextResponse } from "next/server";
import { hasPermission, type Role } from "@sinc/permissions";
import { createTaskSchema, updateTaskStatusSchema } from "@sinc/validation";
import { getWorkspaceContext } from "@/lib/auth/get-workspace-context";
import { computeTotalPages, parsePaginationParams, sanitizeSearchTerm } from "@/lib/http/pagination";
import { getSafeErrorMessage } from "@/lib/http/errors";

const taskStatuses = ["TODO", "IN_PROGRESS", "DONE", "CANCELLED"] as const;

export async function GET(request: NextRequest) {
  try {
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role } = context;
    if (!hasPermission(role as Role, "tasks.view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const pagination = parsePaginationParams(request.nextUrl.searchParams);
    if (!pagination.success) {
      return NextResponse.json({ error: "Invalid pagination parameters" }, { status: 400 });
    }
    const { page, limit, search: rawSearch = "" } = pagination.data;
    const search = sanitizeSearchTerm(rawSearch);

    let query = supabase
      .from("tasks")
      .select("id,title,description,status,priority,due_at,assigned_to_id,created_at,updated_at", {
        count: "exact",
      })
      .eq("organization_id", organizationId)
      .order("due_at", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });

    const status = request.nextUrl.searchParams.get("status");
    if (status) {
      if (!taskStatuses.includes(status as (typeof taskStatuses)[number])) {
        return NextResponse.json({ error: "Invalid task status" }, { status: 400 });
      }
      query = query.eq("status", status);
    }
    if (search) query = query.ilike("title", `%${search}%`);

    const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
    if (error) throw error;
    const total = count ?? 0;
    return NextResponse.json({ data: data ?? [], page, limit, total, totalPages: computeTotalPages(total, limit) });
  } catch (error) {
    console.error("tasks.list failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to load tasks" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role, profile } = context;
    if (!hasPermission(role as Role, "tasks.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }
    const parsed = createTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid task details", issues: parsed.error.flatten() }, { status: 400 });
    }
    const input = parsed.data;
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        organization_id: organizationId,
        title: input.title,
        description: input.description || null,
        priority: input.priority,
        due_at: input.dueAt?.toISOString() ?? null,
        created_by_id: profile.id,
        assigned_to_id: input.assignedToId ?? profile.id,
      })
      .select("id,title,description,status,priority,due_at,assigned_to_id,created_at,updated_at")
      .single();
    if (error) {
      if (error.code === "23514" || error.code === "23503") {
        return NextResponse.json(
          { error: "The selected assignee is not an active member of this workspace" },
          { status: 400 }
        );
      }
      throw error;
    }
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    console.error("tasks.create failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to create task" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, role } = context;
    if (!hasPermission(role as Role, "tasks.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }
    const parsed = updateTaskStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid task update", issues: parsed.error.flatten() }, { status: 400 });
    }
    const { id, status } = parsed.data;
    const { data, error } = await supabase
      .from("tasks")
      .update({
        status,
        completed_at: status === "DONE" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("organization_id", organizationId)
      .select("id,title,description,status,priority,due_at,assigned_to_id,created_at,updated_at")
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    return NextResponse.json({ data });
  } catch (error) {
    console.error("tasks.update failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to update task" }, { status: 500 });
  }
}
