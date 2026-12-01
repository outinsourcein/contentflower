import { NextResponse } from "next/server";
import { createSessionCookie, verifyPassword } from "@/lib/auth";
import { query } from "@/lib/db";

interface LoginBody {
  email?: string;
  password?: string;
}

export async function POST(request: Request) {
  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 },
    );
  }

  try {
    const res = await query<{
      id: string;
      email: string;
      password_hash: string;
    }>(
      "SELECT id, email, password_hash FROM users WHERE email = $1 LIMIT 1",
      [email],
    );

    const user = res.rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 },
      );
    }

    await createSessionCookie({ id: user.id, email: user.email });

    return NextResponse.json({
      user: { id: user.id, email: user.email },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Database error while signing in";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
