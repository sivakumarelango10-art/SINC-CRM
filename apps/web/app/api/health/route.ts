import { NextResponse } from "next/server";
export const runtime = "nodejs";
export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "sinc-crm-web",
    deploymentMode: process.env.DEPLOYMENT_MODE === "private" ? "private" : "saas",
    timestamp: new Date().toISOString()
  });
}
