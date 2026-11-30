import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/types/database";

export type Workspace = Database["public"]["Tables"]["workspaces"]["Row"];

export interface ActiveWorkspaceContext {
  user: {
    id: string;
    email?: string;
  };
  workspace: Workspace | null;
  hasActiveSubscription: boolean;
}

export async function getActiveWorkspace(): Promise<ActiveWorkspaceContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) {
    return {
      user: { id: user.id, email: user.email },
      workspace: null,
      hasActiveSubscription: false,
    };
  }

  const { data: workspace } = await supabase
    .from("workspaces")
    .select("*")
    .eq("id", membership.workspace_id)
    .single();

  const hasActiveSubscription =
    workspace?.plan_status === "trialing" || workspace?.plan_status === "active";

  return {
    user: { id: user.id, email: user.email },
    workspace: workspace ?? null,
    hasActiveSubscription,
  };
}
