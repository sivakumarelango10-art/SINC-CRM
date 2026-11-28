import {NextResponse} from "next/server";
import {hasPermission,type Role} from "@sinc/permissions";
import {getWorkspaceContext} from "@/lib/auth/get-workspace-context";

export async function GET(){
 try{
  const context=await getWorkspaceContext();
  if(!context)return NextResponse.json({error:"Authentication and workspace membership required"},{status:401});
  const {supabase,organizationId,role}=context;
  if(!hasPermission(role as Role,"deals.view"))return NextResponse.json({error:"Forbidden"},{status:403});
  const {data,error}=await supabase.from("pipelines").select("id,name,is_default,stages:pipeline_stages(id,name,position,probability,color)")
   .eq("organization_id",organizationId).order("is_default",{ascending:false}).order("name").order("position",{referencedTable:"pipeline_stages",ascending:true});
  if(error)throw error;
  return NextResponse.json({data:data??[]});
 }catch(error){
  console.error("deals.options failed",error instanceof Error?error.message:"unknown error");
  return NextResponse.json({error:"Unable to load deal options"},{status:500});
 }
}
