import { NextRequest, NextResponse } from "next/server";
import { createTaskSchema, updateTaskStatusSchema } from "@sinc/validation";
import { computeTotalPages, parsePaginationParams, sanitizeSearchTerm } from "@/lib/http/pagination";
import { mapDatabaseConstraintResponse, parseJsonBody, requireApiWorkspace } from "@/lib/http/api-handler";
import { getSafeErrorMessage } from "@/lib/http/errors";

const TASK_STATUSES = ["TODO", "IN_PROGRESS", "DONE", "CANCELLED"] as const;
const TASK_SELECT = "id,title,description,status,priority,due_at,assigned_to_id,created_at,updated_at";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiWorkspace("tasks.view", { request, key: "tasks.list", mode: "read" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId } = auth.context;

    const pagination = parsePaginationParams(request.nextUrl.searchParams);
    if (!pagination.success) {
      return NextResponse.json({ error: "Invalid pagination parameters" }, { status: 400 });
    }
    const { page, limit, search: rawSearch = "" } = pagination.data;
    const search = sanitizeSearchTerm(rawSearch);

    let query = supabase
      .from("tasks")
      .select(TASK_SELECT, { count: "exact" })
      .eq("organization_id", organizationId)
      .order("due_at", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });

    const status = request.nextUrl.searchParams.get("status");
    if (status) {
      if (!TASK_STATUSES.includes(status as (typeof TASK_STATUSES)[number])) {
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
    const auth = await requireApiWorkspace("tasks.manage", { request, key: "tasks.create", mode: "write" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId, profile } = auth.context;

    const parsedBody = await parseJsonBody(request, createTaskSchema, "Invalid task details");
    if (!parsedBody.ok) return parsedBody.response;
    const input = parsedBody.data;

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
      .select(TASK_SELECT)
      .single();
    if (error) {
      const mapped = mapDatabaseConstraintResponse(
        error,
        "The selected assignee is not an active member of this workspace"
      );
      if (mapped) return mapped;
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
    const auth = await requireApiWorkspace("tasks.manage", { request, key: "tasks.update", mode: "write" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId } = auth.context;

    const parsedBody = await parseJsonBody(request, updateTaskStatusSchema, "Invalid task update");
    if (!parsedBody.ok) return parsedBody.response;
    const { id, status } = parsedBody.data;

    const { data, error } = await supabase
      .from("tasks")
      .update({
        status,
        completed_at: status === "DONE" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("organization_id", organizationId)
      .select(TASK_SELECT)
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
