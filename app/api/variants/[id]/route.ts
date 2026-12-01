import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getActiveWorkspace } from "@/lib/workspace";

interface PatchVariantBody {
  content?: string;
  social_account_id?: string | null;
  scheduled_at?: string | null;
  status?: "draft" | "scheduled" | "processing" | "published" | "failed";
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.workspace) {
    return NextResponse.json({ error: "No workspace found" }, { status: 403 });
  }

  const { id } = await context.params;
  let body: PatchVariantBody;
  try {
    body = (await request.json()) as PatchVariantBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const allowedStatus = new Set(["draft", "scheduled"]);
  const nextStatus =
    body.status && allowedStatus.has(body.status) ? body.status : "draft";

  const updated = await query(
    `UPDATE post_variants
        SET content = $1,
            social_account_id = $2,
            scheduled_at = $3,
            status = $4
      WHERE id = $5 AND workspace_id = $6
      RETURNING *`,
    [
      (body.content ?? "").trim(),
      body.social_account_id || null,
      body.scheduled_at || null,
      nextStatus,
      id,
      ctx.workspace.id,
    ],
  );

  if (!updated.rows[0]) {
    return NextResponse.json({ error: "Variant not found" }, { status: 404 });
  }

  return NextResponse.json({ variant: updated.rows[0] });
}
