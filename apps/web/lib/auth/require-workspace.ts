import { redirect } from "next/navigation";
import { resolveWorkspaceState } from "@/lib/auth/get-workspace-context";

export async function requireWorkspace() {
  const resolution = await resolveWorkspaceState();
  if (resolution.status === "unauthenticated") redirect("/login");
  if (resolution.status === "no_workspace") redirect("/app/onboarding");
  return resolution.context;
}
