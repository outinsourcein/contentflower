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
    back.searchParams.set("oauth_error", error || "LinkedIn authorization cancelled.");
    return NextResponse.redirect(back);
  }

  const cookieStore = await cookies();
  const savedState = cookieStore.get("cf_oauth_li_state")?.value;
  cookieStore.delete("cf_oauth_li_state");

  if (!savedState || savedState !== state) {
    back.searchParams.set("oauth_error", "Invalid OAuth state. Please try again.");
    return NextResponse.redirect(back);
  }

  const clientId = process.env.LINKEDIN_CLIENT_ID || "";
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET || "";
  const redirectUri =
    process.env.LINKEDIN_REDIRECT_URI ||
    `${url.origin}/api/oauth/linkedin/callback`;

  try {
    const tokenRes = await fetch(
      "https://www.linkedin.com/oauth/v2/accessToken",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri,
          client_id: clientId,
          client_secret: clientSecret,
        }),
      },
    );

    if (!tokenRes.ok) {
      back.searchParams.set(
        "oauth_error",
        `LinkedIn token exchange failed (${tokenRes.status}).`,
      );
      return NextResponse.redirect(back);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      expires_in?: number;
      refresh_token?: string;
    };

    let platformUserId = `li_${Date.now()}`;
    let accountName = "LinkedIn Account";

    const meRes = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (meRes.ok) {
      const me = (await meRes.json()) as {
        sub?: string;
        name?: string;
        email?: string;
      };
      if (me.sub) platformUserId = me.sub;
      if (me.name || me.email) accountName = me.name || me.email || accountName;
    }

    const expiresAt = tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
      : null;

    await query(
      `INSERT INTO social_accounts (
         workspace_id, platform, platform_user_id, account_name,
         access_token, refresh_token, token_expires_at
       ) VALUES ($1, 'linkedin', $2, $3, $4, $5, $6)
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

    back.searchParams.set("connected", "linkedin");
    return NextResponse.redirect(back);
  } catch {
    back.searchParams.set("oauth_error", "Network error connecting LinkedIn.");
    return NextResponse.redirect(back);
  }
}
