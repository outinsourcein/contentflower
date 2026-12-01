import { NextResponse } from "next/server";
import { n8nConnectionStatus } from "@/lib/flower/n8n-client";
import { getActiveWorkspace } from "@/lib/workspace";

export async function GET() {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(n8nConnectionStatus());
}
