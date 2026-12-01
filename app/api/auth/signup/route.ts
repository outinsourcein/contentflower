import { NextResponse } from "next/server";
import { createSessionCookie, hashPassword } from "@/lib/auth";
import { getDbPool } from "@/lib/db";

interface SignupBody {
  email?: string;
  password?: string;
  fullName?: string;
}

export async function POST(request: Request) {
  let body: SignupBody;
  try {
    body = (await request.json()) as SignupBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  const fullName = body.fullName?.trim() ?? "";

  if (!email || !email.includes("@")) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  if (password.length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters." },
      { status: 400 },
    );
  }

  const client = await getDbPool().connect();
  try {
    await client.query("BEGIN");

    const existing = await client.query<{ id: string }>(
      "SELECT id FROM users WHERE email = $1 LIMIT 1",
      [email],
    );
    if (existing.rows.length > 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in." },
        { status: 409 },
      );
    }

    const passwordHash = hashPassword(password);
    const userRes = await client.query<{ id: string; email: string }>(
      `INSERT INTO users (email, password_hash, full_name)
       VALUES ($1, $2, $3)
       RETURNING id, email`,
      [email, passwordHash, fullName],
    );
    const user = userRes.rows[0];

    const workspaceName =
      (fullName || email.split("@")[0] || "My") + "'s workspace";
    const wsRes = await client.query<{ id: string }>(
      `INSERT INTO workspaces (owner_id, name, plan_status)
       VALUES ($1, $2, 'trialing')
       RETURNING id`,
      [user.id, workspaceName],
    );
    const workspaceId = wsRes.rows[0].id;

    await client.query(
      `INSERT INTO workspace_members (workspace_id, user_id, role)
       VALUES ($1, $2, 'owner')`,
      [workspaceId, user.id],
    );

    await client.query(
      `INSERT INTO brand_configs (workspace_id)
       VALUES ($1)`,
      [workspaceId],
    );

    await client.query("COMMIT");

    await createSessionCookie({ id: user.id, email: user.email });

    return NextResponse.json(
      { user: { id: user.id, email: user.email }, workspaceId },
      { status: 201 },
    );
  } catch (err: unknown) {
    await client.query("ROLLBACK").catch(() => {});
    const message =
      err instanceof Error ? err.message : "Failed to create account";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    client.release();
  }
}
