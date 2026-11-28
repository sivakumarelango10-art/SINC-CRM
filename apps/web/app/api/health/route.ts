import { NextResponse } from "next/server";
import { getDeploymentMode } from "@/lib/env/server";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "sinc-crm-web",
    deploymentMode: getDeploymentMode(),
    timestamp: new Date().toISOString(),
  });
}
