import { redirect } from "next/navigation";
import { ensureUserWorkflowsTable, query } from "@/lib/db";
import { getActiveWorkspace } from "@/lib/workspace";
import { StudioWorkspace, type SavedWorkflowRow } from "./studio-workspace";

export default async function StudioPage() {
  const ctx = await getActiveWorkspace();
  if (!ctx) redirect("/login");
  if (!ctx.workspace) return null;

  await ensureUserWorkflowsTable();

  const [brandRes, workflowsRes] = await Promise.all([
    query<{ tone_of_voice: string; brand_name: string }>(
      `SELECT brand_name, tone_of_voice
         FROM brand_configs
        WHERE workspace_id = $1 AND client_id IS NULL
        LIMIT 1`,
      [ctx.workspace.id],
    ),
    query<SavedWorkflowRow>(
      `SELECT id, plan_id, flow_id, platforms, brand_tone, schedule_cron,
              mode, n8n_workflow_id, user_execution_webhook, created_at
         FROM user_workflows
        WHERE workspace_id = $1 AND user_id = $2
        ORDER BY updated_at DESC
        LIMIT 20`,
      [ctx.workspace.id, ctx.user.id],
    ),
  ]);

  return (
    <StudioWorkspace
      workspaceName={ctx.workspace.name}
      defaultBrandTone={
        brandRes.rows[0]?.tone_of_voice ||
        "Direct, practical, structured paragraphs with clear takeaways"
      }
      initialWorkflows={workflowsRes.rows}
    />
  );
}
