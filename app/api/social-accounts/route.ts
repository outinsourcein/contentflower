import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getActiveWorkspace } from "@/lib/workspace";

interface ConnectAccountBody {
  platform?: "linkedin" | "x";
  account_name?: string;
  platform_user_id?: string;
  access_token?: string;
}

export async function GET() {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.workspace) {
    return NextResponse.json({ error: "No workspace found" }, { status: 403 });
  }

  const res = await query(
    `SELECT id, workspace_id, platform, platform_user_id, account_name, token_expires_at, created_at
       FROM social_accounts
      WHERE workspace_id = $1
      ORDER BY created_at DESC`,
    [ctx.workspace.id],
  );

  return NextResponse.json({ accounts: res.rows });
}

export async function POST(request: Request) {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.workspace) {
    return NextResponse.json({ error: "No workspace found" }, { status: 403 });
  }

  let body: ConnectAccountBody;
  try {
    body = (await request.json()) as ConnectAccountBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const platform = body.platform;
  if (platform !== "linkedin" && platform !== "x") {
    return NextResponse.json(
      { error: "platform must be 'linkedin' or 'x'" },
      { status: 400 },
    );
  }

  const accountName = (body.account_name ?? "").trim();
  const platformUserId = (
    body.platform_user_id?.trim() ||
    accountName.replace(/[^a-zA-Z0-9_.-]/g, "_") ||
    `${platform}_${Date.now()}`
  ).slice(0, 120);
  const accessToken = (body.access_token ?? "").trim();

  if (!accessToken) {
    return NextResponse.json(
      { error: "Access token is required." },
      { status: 400 },
    );
  }

  const res = await query(
    `INSERT INTO social_accounts (
       workspace_id, platform, platform_user_id, account_name, access_token
     ) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (workspace_id, platform, platform_user_id)
     DO UPDATE SET
       account_name = EXCLUDED.account_name,
       access_token = EXCLUDED.access_token
     RETURNING id, workspace_id, platform, platform_user_id, account_name, token_expires_at, created_at`,
    [
      ctx.workspace.id,
      platform,
      platformUserId,
      accountName || platformUserId,
      accessToken,
    ],
  );

  return NextResponse.json({ account: res.rows[0] }, { status: 201 });
}

export async function DELETE(request: Request) {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.workspace) {
    return NextResponse.json({ error: "No workspace found" }, { status: 403 });
  }

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  await query(
    `DELETE FROM social_accounts WHERE id = $1 AND workspace_id = $2`,
    [id, ctx.workspace.id],
  );

  return NextResponse.json({ ok: true });
}
