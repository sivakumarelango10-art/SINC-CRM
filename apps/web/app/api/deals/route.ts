import {NextRequest,NextResponse} from "next/server";
import {hasPermission,type Role} from "@sinc/permissions";
import {createDealSchema} from "@sinc/validation";
import {getWorkspaceContext} from "@/lib/auth/get-workspace-context";
import {parsePaginationParams} from "@/lib/http/pagination";

export async function GET(request:NextRequest){
 try{
  const context=await getWorkspaceContext();
  if(!context)return NextResponse.json({error:"Authentication and workspace membership required"},{status:401});
  const {supabase,organizationId,role}=context;
  if(!hasPermission(role as Role,"deals.view"))return NextResponse.json({error:"Forbidden"},{status:403});
  const pagination=parsePaginationParams(request.nextUrl.searchParams);
  if(!pagination.success)return NextResponse.json({error:"Invalid pagination parameters"},{status:400});
  const {page,limit,search:rawSearch=""}=pagination.data;
  const search=rawSearch.replace(/[%_,]/g," ");
  let query=supabase.from("deals").select("id,title,value,currency,status,expected_close,created_at,pipeline:pipelines(name),stage:pipeline_stages(name,probability,color),company:companies(name)",{count:"exact"})
   .eq("organization_id",organizationId).order("created_at",{ascending:false});
  const status=request.nextUrl.searchParams.get("status");
  if(status&&["OPEN","WON","LOST"].includes(status))query=query.eq("status",status);
  if(search)query=query.ilike("title",`%${search}%`);
  const {data,error,count}=await query.range((page-1)*limit,page*limit-1);
  if(error)throw error;
  return NextResponse.json({data:data??[],page,limit,total:count??0});
 }catch(error){
  console.error("deals.list failed",error instanceof Error?error.message:"unknown error");
  return NextResponse.json({error:"Unable to load deals"},{status:500});
 }
}

export async function POST(request:NextRequest){
 try{
  const context=await getWorkspaceContext();
  if(!context)return NextResponse.json({error:"Authentication and workspace membership required"},{status:401});
  const {supabase,organizationId,role,user}=context;
  if(!hasPermission(role as Role,"deals.create"))return NextResponse.json({error:"Forbidden"},{status:403});
  let body:unknown;
  try{body=await request.json();}catch{return NextResponse.json({error:"Request body must be valid JSON"},{status:400});}
  const parsed=createDealSchema.safeParse(body);
  if(!parsed.success)return NextResponse.json({error:"Invalid deal details",issues:parsed.error.flatten()},{status:400});
  const {data:profile,error:profileError}=await supabase.from("users").select("id").eq("auth_user_id",user.id).single();
  if(profileError||!profile)return NextResponse.json({error:"User profile unavailable"},{status:409});
  const input=parsed.data;
  const {data,error}=await supabase.from("deals").insert({
   organization_id:organizationId,pipeline_id:input.pipelineId,stage_id:input.stageId,title:input.title,
   value:input.value,company_id:input.companyId??null,lead_id:input.leadId??null,
   expected_close:input.expectedClose?.toISOString()??null,owner_id:profile.id
  }).select("id,title,value,currency,status,expected_close,created_at").single();
  if(error){if(error.code==="23514"||error.code==="23503")return NextResponse.json({error:"The selected pipeline, stage, company, or lead is not available in this workspace"},{status:400});throw error;}
  return NextResponse.json({data},{status:201});
 }catch(error){
  console.error("deals.create failed",error instanceof Error?error.message:"unknown error");
  return NextResponse.json({error:"Unable to create deal"},{status:500});
 }
}
