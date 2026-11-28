import {redirect} from "next/navigation";
import {requireUser} from "@/lib/auth/require-user";
export async function requireWorkspace(){
 const {supabase,user}=await requireUser();
 const {data:profile,error:profileError}=await supabase.from("users").select("id").eq("auth_user_id",user.id).maybeSingle();
 if(profileError)throw new Error("Unable to load your user profile.");
 if(!profile)redirect("/app/onboarding");
 const {data:membership,error:membershipError}=await supabase.from("organization_members").select("organization_id,role").eq("user_id",profile.id).eq("status","ACTIVE").limit(1).maybeSingle();
 if(membershipError)throw new Error("Unable to load workspace membership.");
 if(!membership)redirect("/app/onboarding");
 return {supabase,user,profile,organizationId:membership.organization_id,role:membership.role};
}
