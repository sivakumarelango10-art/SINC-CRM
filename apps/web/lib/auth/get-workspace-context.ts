import {createSupabaseServerClient} from "@/lib/supabase/server";
export async function getWorkspaceContext(){
 const supabase=await createSupabaseServerClient();
 const {data:{user},error:userError}=await supabase.auth.getUser();
 if(userError||!user)return null;
 const {data:profile,error:profileError}=await supabase.from("users").select("id").eq("auth_user_id",user.id).maybeSingle();
 if(profileError)throw new Error("Unable to load your user profile.");
 if(!profile)return null;
 const {data:membership,error:membershipError}=await supabase.from("organization_members").select("organization_id,role").eq("user_id",profile.id).eq("status","ACTIVE").limit(1).maybeSingle();
 if(membershipError)throw new Error("Unable to load workspace membership.");
 if(!membership)return null;
 return {supabase,user,profile,organizationId:membership.organization_id as string,role:membership.role as string};
}
