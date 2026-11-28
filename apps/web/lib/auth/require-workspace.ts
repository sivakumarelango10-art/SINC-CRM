import {redirect} from "next/navigation";
import {getWorkspaceContext} from "@/lib/auth/get-workspace-context";
export async function requireWorkspace(){
 const context=await getWorkspaceContext();
 if(!context)redirect("/app/onboarding");
 return context;
}
