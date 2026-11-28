import {NextRequest,NextResponse} from "next/server";
import {hasPermission,type Role} from "@sinc/permissions";
import {createContactSchema} from "@sinc/validation";
import {getWorkspaceContext} from "@/lib/auth/get-workspace-context";
import {parsePaginationParams} from "@/lib/http/pagination";

export async function GET(request:NextRequest){
 try{
  const context=await getWorkspaceContext();
  if(!context)return NextResponse.json({error:"Authentication and workspace membership required"},{status:401});
  const {supabase,organizationId,role}=context;
  if(!hasPermission(role as Role,"contacts.view"))return NextResponse.json({error:"Forbidden"},{status:403});
  const pagination=parsePaginationParams(request.nextUrl.searchParams);
  if(!pagination.success)return NextResponse.json({error:"Invalid pagination parameters"},{status:400});
  const {page,limit,search=""}=pagination.data;
  let query=supabase.from("contacts").select("id,first_name,last_name,email,phone,job_title,source,status,company_id,created_at",{count:"exact"}).eq("organization_id",organizationId).eq("status","ACTIVE").order("created_at",{ascending:false});
  if(search)query=query.ilike("first_name",`%${search.replace(/[%_,]/g," ")}%`);
  const {data,error,count}=await query.range((page-1)*limit,page*limit-1);
  if(error)throw error;
  return NextResponse.json({data:data??[],page,limit,total:count??0});
 }catch(error){console.error("contacts.list failed",error instanceof Error?error.message:"unknown");return NextResponse.json({error:"Unable to load contacts"},{status:500});}
}
export async function POST(request:NextRequest){
 try{
  const context=await getWorkspaceContext();
  if(!context)return NextResponse.json({error:"Authentication and workspace membership required"},{status:401});
  const {supabase,organizationId,role,user}=context;
  if(!hasPermission(role as Role,"contacts.create"))return NextResponse.json({error:"Forbidden"},{status:403});
  let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:"Request body must be valid JSON"},{status:400});}
  const parsed=createContactSchema.safeParse(body);
  if(!parsed.success)return NextResponse.json({error:"Invalid contact details",issues:parsed.error.flatten()},{status:400});
  const input=parsed.data;
  if(input.companyId){
   const {data:company,error:companyError}=await supabase.from("companies").select("id").eq("id",input.companyId).eq("organization_id",organizationId).maybeSingle();
   if(companyError)throw companyError;if(!company)return NextResponse.json({error:"Company not found in this workspace"},{status:400});
  }
  const {data:profile,error:profileError}=await supabase.from("users").select("id").eq("auth_user_id",user.id).single();
  if(profileError||!profile)return NextResponse.json({error:"User profile unavailable"},{status:409});
  const {data,error}=await supabase.from("contacts").insert({organization_id:organizationId,first_name:input.firstName,last_name:input.lastName||null,email:input.email||null,phone:input.phone||null,job_title:input.jobTitle||null,source:input.source||null,company_id:input.companyId??null,owner_id:profile.id}).select("id,first_name,last_name,email,phone,job_title,source,status,company_id,created_at").single();
  if(error)throw error;return NextResponse.json({data},{status:201});
 }catch(error){console.error("contacts.create failed",error instanceof Error?error.message:"unknown");return NextResponse.json({error:"Unable to create contact"},{status:500});}
}
