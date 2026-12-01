import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getActiveWorkspace } from "@/lib/workspace";

function getAppOrigin(request: Request): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  }
  const proto = request.headers.get("x-forwarded-proto") || "https";
  const host =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (host) return `${proto}://${host}`;
  return new URL(request.url).origin;
}

export async function GET(request: Request) {
  const origin = getAppOrigin(request);
  const ctx = await getActiveWorkspace();
  if (!ctx?.workspace) {
    return NextResponse.redirect(`${origin}/login`);
  }

  const clientId = process.env.X_CLIENT_ID;
  const redirectUri =
    process.env.X_REDIRECT_URI || `${origin}/api/oauth/x/callback`;

  if (!clientId) {
    const back = new URL("/dashboard/publishing", origin);
    back.searchParams.set(
      "oauth_error",
      "X_CLIENT_ID is not set in .env yet. You can add it or use Direct Token Connect below.",
    );
    return NextResponse.redirect(back);
  }

  const state = crypto.randomBytes(16).toString("hex");
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto
    .createHash("sha256")
    .update(verifier)
    .digest("base64url");

  const cookieStore = await cookies();
  cookieStore.set("cf_oauth_x_state", `${state}:${verifier}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  const authUrl = new URL("https://twitter.com/i/oauth2/authorize");
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", "tweet.read tweet.write users.read offline.access");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", challenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  return NextResponse.redirect(authUrl);
}
