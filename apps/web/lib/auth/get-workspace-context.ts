import { cookies } from "next/headers";
import { uuidSchema } from "@sinc/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type OrganizationMeta = { name: string; currency: string } | { name: string; currency: string }[] | null;

function extractOrgMeta(raw: OrganizationMeta): { name: string; currency: string } {
  const org = Array.isArray(raw) ? raw[0] : raw;
  return {
    name: org?.name || "Workspace",
    currency: org?.currency || "INR",
  };
}

export type WorkspaceContext = {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  user: NonNullable<Awaited<ReturnType<Awaited<ReturnType<typeof createSupabaseServerClient>>["auth"]["getUser"]>>["data"]["user"]>;
  profile: { id: string; full_name: string | null; email: string };
  userName: string;
  workspaceName: string;
  currency: string;
  organizationId: string;
  role: string;
};

export type WorkspaceResolution =
  | { status: "unauthenticated" }
  | { status: "no_workspace" }
  | { status: "ready"; context: WorkspaceContext };

export async function resolveWorkspaceState(): Promise<WorkspaceResolution> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "unauthenticated" };

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("id,full_name,email")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  if (profileError) throw new Error("Unable to load your user profile.");
  if (!profile) return { status: "no_workspace" };

  const cookieStore = await cookies();
  const rawActiveOrgId = cookieStore.get("sinc_org_id")?.value;
  const parsedOrgId = uuidSchema.safeParse(rawActiveOrgId);
  const activeOrganizationId = parsedOrgId.success ? parsedOrgId.data : null;

  const buildMembershipQuery = () =>
    supabase
      .from("organization_members")
      .select("organization_id,role,organization:organizations(name,currency)")
      .eq("user_id", profile.id)
      .eq("status", "ACTIVE")
      .order("joined_at", { ascending: true });

  let membershipQuery = buildMembershipQuery();
  if (activeOrganizationId) {
    membershipQuery = membershipQuery.eq("organization_id", activeOrganizationId);
  }
  const membershipResult = await membershipQuery.limit(1).maybeSingle();
  let membership = membershipResult.data;
  if (membershipResult.error) throw new Error("Unable to load workspace membership.");

  if (!membership && activeOrganizationId) {
    const fallback = await buildMembershipQuery().limit(1).maybeSingle();
    if (fallback.error) throw new Error("Unable to load workspace membership.");
    membership = fallback.data;
  }
  if (!membership) return { status: "no_workspace" };

  const orgMeta = extractOrgMeta(membership.organization as OrganizationMeta);
  const userName = profile.full_name || profile.email || user.email || "User";

  return {
    status: "ready",
    context: {
      supabase,
      user,
      profile,
      userName,
      workspaceName: orgMeta.name,
      currency: orgMeta.currency,
      organizationId: membership.organization_id as string,
      role: membership.role as string,
    },
  };
}

export async function getWorkspaceContext(): Promise<WorkspaceContext | null> {
  const result = await resolveWorkspaceState();
  return result.status === "ready" ? result.context : null;
}
