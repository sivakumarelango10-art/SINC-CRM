import {NextResponse,type NextRequest} from "next/server";
import {createServerClient,type CookieOptions} from "@supabase/ssr";
import {cookies} from "next/headers";

type CookieToSet = {name:string;value:string;options:CookieOptions};

export async function GET(request:NextRequest){
 const code=request.nextUrl.searchParams.get("code");
 const next=request.nextUrl.searchParams.get("next");
 const requestOrigin=new URL(request.url).origin;
 let destination=new URL("/app/onboarding",request.url);
 if(next){
  const candidate=new URL(next,request.url);
  if(candidate.origin===requestOrigin)destination=candidate;
 }
 if(!code)return NextResponse.redirect(new URL("/login?error=auth_callback",request.url));
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return NextResponse.redirect(new URL("/login?error=auth_config",request.url));
 const cookieStore=await cookies();
 const supabase=createServerClient(url,key,{cookies:{
  getAll:()=>cookieStore.getAll(),
  setAll:(values:CookieToSet[])=>values.forEach(({name,value,options})=>cookieStore.set(name,value,options))
 }});
 const {error}=await supabase.auth.exchangeCodeForSession(code);
 if(error)return NextResponse.redirect(new URL("/login?error=auth_callback",request.url));
 return NextResponse.redirect(destination);
}
