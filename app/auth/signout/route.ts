import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

export async function POST(request: Request) {
  await clearSessionCookie();
  const origin = (
    process.env.NEXT_PUBLIC_APP_URL ||
    `${request.headers.get("x-forwarded-proto") || "https"}://${request.headers.get("x-forwarded-host") || request.headers.get("host") || new URL(request.url).host}`
  ).replace(/\/+$/, "");
  return NextResponse.redirect(`${origin}/login`, { status: 303 });
}
