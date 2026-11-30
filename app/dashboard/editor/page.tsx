import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getActiveWorkspace } from "@/lib/workspace";
import { EditorWorkspace, type SafeSocialAccount } from "./editor-workspace";

export default async function EditorPage() {
  const ctx = await getActiveWorkspace();
  if (!ctx) redirect("/login");
  if (!ctx.workspace) return null;

  const supabase = await createClient();

  const [postsRes, variantsRes, accountsRes] = await Promise.all([
    supabase
      .from("posts")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("post_variants")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("updated_at", { ascending: false })
      .limit(60),
    supabase
      .from("social_accounts")
      .select("id, platform, account_name, platform_user_id")
      .eq("workspace_id", ctx.workspace.id),
  ]);

  return (
    <EditorWorkspace
      workspaceId={ctx.workspace.id}
      hasActiveSubscription={ctx.hasActiveSubscription}
      initialPosts={postsRes.data ?? []}
      initialVariants={variantsRes.data ?? []}
      socialAccounts={(accountsRes.data ?? []) as SafeSocialAccount[]}
    />
  );
}
