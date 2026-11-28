import { NextResponse } from "next/server";
import { hasPermission, type Role } from "@sinc/permissions";
import { requireApiWorkspace } from "@/lib/http/api-handler";
import { getSafeErrorMessage } from "@/lib/http/errors";

export async function GET() {
  try {
    const auth = await requireApiWorkspace("activities.create", { key: "activities.options", mode: "read" });
    if (!auth.ok) return auth.response;
    const { supabase, organizationId, role } = auth.context;
    const typedRole = role as Role;
    const canViewContacts = hasPermission(typedRole, "contacts.view");
    const canViewDeals = hasPermission(typedRole, "deals.view");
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
