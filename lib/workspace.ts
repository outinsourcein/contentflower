import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import type { Database } from "@/lib/types/database";

export type Workspace = Database["public"]["Tables"]["workspaces"]["Row"];

export interface ActiveWorkspaceContext {
  user: {
    id: string;
    email: string;
  };
  workspace: Workspace | null;
  hasActiveSubscription: boolean;
}

export async function getActiveWorkspace(): Promise<ActiveWorkspaceContext | null> {
  const user = await getSessionUser();
  if (!user) {
    return null;
  }

  const res = await query<Workspace>(
    `SELECT w.*
       FROM workspaces w
       JOIN workspace_members m ON m.workspace_id = w.id
      WHERE m.user_id = $1
      ORDER BY w.created_at ASC
      LIMIT 1`,
    [user.id],
  );

  const workspace = res.rows[0] ?? null;
  const hasActiveSubscription =
    workspace?.plan_status === "trialing" ||
    workspace?.plan_status === "active";

  return {
    user: { id: user.id, email: user.email },
    workspace,
    hasActiveSubscription,
  };
}
