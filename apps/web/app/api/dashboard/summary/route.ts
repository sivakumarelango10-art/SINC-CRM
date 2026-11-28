import { NextResponse } from "next/server";
import { hasPermission, type Role } from "@sinc/permissions";
import { getWorkspaceContext } from "@/lib/auth/get-workspace-context";
import { getSafeErrorMessage } from "@/lib/http/errors";

export async function GET() {
  try {
    const context = await getWorkspaceContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication and workspace membership required" }, { status: 401 });
    }
    const { supabase, organizationId, user, profile, role } = context;
    const typedRole = role as Role;

    const canViewDeals = hasPermission(typedRole, "deals.view");
    const canViewActivities = hasPermission(typedRole, "activities.view");
    const canViewLeads = hasPermission(typedRole, "leads.view");

    const [organization, metrics, recentDeals, recentActivities, leadSources] = await Promise.all([
      supabase.from("organizations").select("name,currency").eq("id", organizationId).single(),
      supabase.rpc("get_dashboard_metrics", { p_organization_id: organizationId }),
      canViewDeals
        ? supabase
            .from("deals")
            .select(
              "id,title,value,currency,status,created_at,pipeline:pipelines(name),stage:pipeline_stages(name),company:companies(name)"
            )
            .eq("organization_id", organizationId)
            .order("created_at", { ascending: false })
            .limit(4)
        : Promise.resolve({ data: [], error: null }),
      canViewActivities
        ? supabase
            .from("activities")
            .select(
              "id,type,subject,body,occurred_at,contact:contacts(first_name,last_name),deal:deals(title)"
            )
            .eq("organization_id", organizationId)
            .order("occurred_at", { ascending: false })
            .limit(4)
        : Promise.resolve({ data: [], error: null }),
      canViewLeads
        ? supabase
            .from("leads")
            .select("source")
            .eq("organization_id", organizationId)
            .order("created_at", { ascending: false })
            .limit(500)
        : Promise.resolve({ data: [], error: null }),
    ]);

    for (const result of [organization, metrics, recentDeals, recentActivities, leadSources]) {
      if (result.error) throw result.error;
    }
    if (!organization.data) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }

    const sourceCounts = new Map<string, number>();
    for (const lead of leadSources.data ?? []) {
      const key = lead.source?.trim() || "Other";
      sourceCounts.set(key, (sourceCounts.get(key) ?? 0) + 1);
    }
    const totalSources = [...sourceCounts.values()].reduce((sum, count) => sum + count, 0);
    const sources = [...sourceCounts.entries()]
      .map(([name, count]) => ({
        name,
        count,
        percent: totalSources ? Math.round((count / totalSources) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return NextResponse.json({
      data: {
        workspaceName: organization.data.name,
        userName: profile.full_name || profile.email || user.email || "User",
        role,
        currency: organization.data.currency || "INR",
        metrics: metrics.data ?? {},
        recentDeals: recentDeals.data ?? [],
        recentActivities: recentActivities.data ?? [],
        leadSources: sources,
      },
    });
  } catch (error) {
    console.error("dashboard.summary failed", getSafeErrorMessage(error));
    return NextResponse.json(
      { error: "Unable to load dashboard data. Confirm that all database migrations are applied." },
      { status: 500 }
    );
  }
}
