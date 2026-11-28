import {cookies} from "next/headers";
import {createSupabaseServerClient} from "@/lib/supabase/server";

export async function getWorkspaceContext(){
 const supabase=await createSupabaseServerClient();
 const {data:{user},error:userError}=await supabase.auth.getUser();
 if(userError||!user)return null;
 const {data:profile,error:profileError}=await supabase.from("users").select("id").eq("auth_user_id",user.id).maybeSingle();
 if(profileError)throw new Error("Unable to load your user profile.");
 if(!profile)return null;
 const cookieStore=await cookies();
 const activeOrganizationId=cookieStore.get("sinc_org_id")?.value;
 const buildMembershipQuery=()=>supabase.from("organization_members").select("organization_id,role")
  .eq("user_id",profile.id).eq("status","ACTIVE").order("joined_at",{ascending:true});
 let membershipQuery=buildMembershipQuery();
 if(activeOrganizationId)membershipQuery=membershipQuery.eq("organization_id",activeOrganizationId);
 const membershipResult=await membershipQuery.limit(1).maybeSingle();
 let membership=membershipResult.data;
 if(membershipResult.error)throw new Error("Unable to load workspace membership.");
 if(!membership&&activeOrganizationId){
  const fallback=await buildMembershipQuery().limit(1).maybeSingle();
  if(fallback.error)throw new Error("Unable to load workspace membership.");
  membership=fallback.data;
 }
 if(!membership)return null;
 return {supabase,user,profile,organizationId:membership.organization_id as string,role:membership.role as string};
}
