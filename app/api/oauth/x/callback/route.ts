import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getActiveWorkspace } from "@/lib/workspace";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = (
    process.env.NEXT_PUBLIC_APP_URL ||
    `${request.headers.get("x-forwarded-proto") || "https"}://${request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host}`
  ).replace(/\/+$/, "");
  const back = new URL("/dashboard/publishing", origin);

  const ctx = await getActiveWorkspace();
  if (!ctx?.workspace) {
    return NextResponse.redirect(`${origin}/login`);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (error || !code) {
    back.searchParams.set("oauth_error", error || "X authorization cancelled.");
    return NextResponse.redirect(back);
  }

  const cookieStore = await cookies();
  const saved = cookieStore.get("cf_oauth_x_state")?.value;
  cookieStore.delete("cf_oauth_x_state");
  const [savedState, verifier] = (saved || "").split(":");

  if (!savedState || !verifier || savedState !== state) {
    back.searchParams.set("oauth_error", "Invalid OAuth state. Please try again.");
    return NextResponse.redirect(back);
  }

  const clientId = process.env.X_CLIENT_ID || "";
  const clientSecret = process.env.X_CLIENT_SECRET || "";
  const redirectUri =
    process.env.X_REDIRECT_URI || `${url.origin}/api/oauth/x/callback`;

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/x-www-form-urlencoded",
    };
    if (clientSecret) {
      headers.Authorization = `Basic ${Buffer.from(
        `${clientId}:${clientSecret}`,
      ).toString("base64")}`;
    }

    const tokenRes = await fetch("https://api.twitter.com/2/oauth2/token", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: clientId,
        code_verifier: verifier,
      }),
    });

    if (!tokenRes.ok) {
      back.searchParams.set(
        "oauth_error",
        `X token exchange failed (${tokenRes.status}).`,
      );
      return NextResponse.redirect(back);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      expires_in?: number;
      refresh_token?: string;
    };

    let platformUserId = `x_${Date.now()}`;
    let accountName = "X Account";

    const meRes = await fetch("https://api.twitter.com/2/users/me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (meRes.ok) {
      const me = (await meRes.json()) as {
        data?: { id?: string; username?: string; name?: string };
      };
      if (me.data?.id) platformUserId = me.data.id;
      if (me.data?.username) accountName = `@${me.data.username}`;
      else if (me.data?.name) accountName = me.data.name;
    }

    const expiresAt = tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
      : null;

    await query(
      `INSERT INTO social_accounts (
         workspace_id, platform, platform_user_id, account_name,
         access_token, refresh_token, token_expires_at
       ) VALUES ($1, 'x', $2, $3, $4, $5, $6)
       ON CONFLICT (workspace_id, platform, platform_user_id)
       DO UPDATE SET
         account_name = EXCLUDED.account_name,
         access_token = EXCLUDED.access_token,
         refresh_token = COALESCE(EXCLUDED.refresh_token, social_accounts.refresh_token),
         token_expires_at = EXCLUDED.token_expires_at`,
      [
        ctx.workspace.id,
        platformUserId,
        accountName,
        tokenData.access_token,
        tokenData.refresh_token ?? null,
        expiresAt,
      ],
    );

    back.searchParams.set("connected", "x");
    return NextResponse.redirect(back);
  } catch {
    back.searchParams.set("oauth_error", "Network error connecting X.");
    return NextResponse.redirect(back);
  }
}
