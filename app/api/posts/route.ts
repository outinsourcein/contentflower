import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getActiveWorkspace } from "@/lib/workspace";

export async function GET() {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.workspace) {
    return NextResponse.json({ error: "No workspace found" }, { status: 403 });
  }

  const [postsRes, variantsRes] = await Promise.all([
    query(
      `SELECT * FROM posts
        WHERE workspace_id = $1
        ORDER BY created_at DESC
        LIMIT 20`,
      [ctx.workspace.id],
    ),
    query(
      `SELECT * FROM post_variants
        WHERE workspace_id = $1
        ORDER BY updated_at DESC
        LIMIT 60`,
      [ctx.workspace.id],
    ),
  ]);

  return NextResponse.json({
    posts: postsRes.rows,
    variants: variantsRes.rows,
  });
}
