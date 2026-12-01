import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { getActiveWorkspace } from "@/lib/workspace";
import {
  PublishingWorkspace,
  type ConnectedAccountRow,
  type QueueVariantRow,
} from "./publishing-workspace";

export default async function PublishingPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; oauth_error?: string }>;
}) {
  const ctx = await getActiveWorkspace();
  if (!ctx) redirect("/login");
  if (!ctx.workspace) return null;

  const sp = await searchParams;

  const [accountsRes, queueRes] = await Promise.all([
    query<ConnectedAccountRow>(
      `SELECT id, platform, platform_user_id, account_name, token_expires_at, created_at
         FROM social_accounts
        WHERE workspace_id = $1
        ORDER BY created_at DESC`,
      [ctx.workspace.id],
    ),
    query<QueueVariantRow>(
      `SELECT v.id, v.platform, v.content, v.status, v.scheduled_at, v.published_at,
              v.error_message, a.account_name
         FROM post_variants v
    LEFT JOIN social_accounts a ON a.id = v.social_account_id
        WHERE v.workspace_id = $1
        ORDER BY COALESCE(v.scheduled_at, v.updated_at) DESC
        LIMIT 30`,
      [ctx.workspace.id],
    ),
  ]);

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL || "https://content.srv1092824.hstgr.cloud";

  return (
    <PublishingWorkspace
      initialAccounts={accountsRes.rows}
      initialQueue={queueRes.rows}
      linkedinOAuthReady={Boolean(
        process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET,
      )}
      xOAuthReady={Boolean(process.env.X_CLIENT_ID)}
      appUrl={appUrl.replace(/\/+$/, "")}
      connectedBanner={sp.connected ?? null}
      oauthErrorBanner={sp.oauth_error ?? null}
    />
  );
}
