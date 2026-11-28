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
    const { supabase, organizationId, role } = context;
    if (!hasPermission(role as Role, "activities.create")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const canViewContacts = hasPermission(role as Role, "contacts.view");
    const canViewDeals = hasPermission(role as Role, "deals.view");
    const [contactsResult, dealsResult] = await Promise.all([
      canViewContacts
        ? supabase
            .from("contacts")
            .select("id,first_name,last_name,email")
            .eq("organization_id", organizationId)
            .eq("status", "ACTIVE")
            .order("first_name")
            .limit(100)
        : Promise.resolve({ data: [], error: null }),
      canViewDeals
        ? supabase
            .from("deals")
            .select("id,title,status")
            .eq("organization_id", organizationId)
            .order("created_at", { ascending: false })
            .limit(100)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (contactsResult.error) throw contactsResult.error;
    if (dealsResult.error) throw dealsResult.error;
    return NextResponse.json({ contacts: contactsResult.data ?? [], deals: dealsResult.data ?? [] });
  } catch (error) {
    console.error("activities.options failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to load activity links" }, { status: 500 });
  }
}
