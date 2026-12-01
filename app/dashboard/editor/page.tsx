import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import type { Database } from "@/lib/types/database";
import { getActiveWorkspace } from "@/lib/workspace";
import { EditorWorkspace, type SafeSocialAccount } from "./editor-workspace";

type PostRow = Database["public"]["Tables"]["posts"]["Row"];
type VariantRow = Database["public"]["Tables"]["post_variants"]["Row"];

export default async function EditorPage() {
  const ctx = await getActiveWorkspace();
  if (!ctx) redirect("/login");
  if (!ctx.workspace) return null;

  const [postsRes, variantsRes, accountsRes] = await Promise.all([
    query<PostRow>(
      `SELECT * FROM posts
        WHERE workspace_id = $1
        ORDER BY created_at DESC
        LIMIT 20`,
      [ctx.workspace.id],
    ),
    query<VariantRow>(
      `SELECT * FROM post_variants
        WHERE workspace_id = $1
        ORDER BY updated_at DESC
        LIMIT 60`,
      [ctx.workspace.id],
    ),
    query<SafeSocialAccount>(
      `SELECT id, platform, account_name, platform_user_id
         FROM social_accounts
        WHERE workspace_id = $1`,
      [ctx.workspace.id],
    ),
  ]);

  return (
    <EditorWorkspace
      workspaceId={ctx.workspace.id}
      hasActiveSubscription={ctx.hasActiveSubscription}
      initialPosts={postsRes.rows}
      initialVariants={variantsRes.rows}
      socialAccounts={accountsRes.rows}
    />
  );
}
