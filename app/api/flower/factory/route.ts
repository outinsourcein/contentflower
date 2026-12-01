import { NextResponse } from "next/server";
import { ensureUserWorkflowsTable, query } from "@/lib/db";
import { deployUserWorkflowViaFactory } from "@/lib/flower/n8n-client";
import { deployUserWorkflowSchema } from "@/lib/flower/workflows";
import { getActiveWorkspace } from "@/lib/workspace";

export async function GET() {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.workspace) {
    return NextResponse.json({ error: "No workspace found" }, { status: 403 });
  }

  await ensureUserWorkflowsTable();
  const res = await query(
    `SELECT id, plan_id, flow_id, platforms, brand_tone, schedule_cron,
            mode, n8n_workflow_id, user_execution_webhook, credential_ids,
            created_at, updated_at
       FROM user_workflows
      WHERE workspace_id = $1
      ORDER BY updated_at DESC
      LIMIT 25`,
    [ctx.workspace.id],
  );

  return NextResponse.json({ workflows: res.rows });
}

export async function POST(request: Request) {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.workspace) {
    return NextResponse.json({ error: "No workspace found" }, { status: 403 });
  }

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const mergedPayload = {
    ...(body as Record<string, unknown>),
    user_id: ctx.user.id,
    user_name: ctx.workspace.name || ctx.user.email.split("@")[0],
  };

  const parsed = deployUserWorkflowSchema.safeParse(mergedPayload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid workflow configuration.",
        details: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  try {
    await ensureUserWorkflowsTable();
    const result = await deployUserWorkflowViaFactory(parsed.data);

    const saved = await query(
      `INSERT INTO user_workflows (
         workspace_id, user_id, plan_id, flow_id, platforms, brand_tone,
         schedule_cron, mode, n8n_workflow_id, user_execution_webhook,
         credential_ids, workflow_json
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12::jsonb)
       RETURNING id, plan_id, flow_id, platforms, brand_tone, schedule_cron,
                 mode, n8n_workflow_id, user_execution_webhook, credential_ids,
                 created_at, updated_at`,
      [
        ctx.workspace.id,
        ctx.user.id,
        parsed.data.job_plan,
        "omni-publisher",
        parsed.data.requirements.platforms,
        parsed.data.requirements.brand_tone,
        parsed.data.requirements.schedule_cron,
        result.mode,
        result.n8n_workflow_id,
        result.user_execution_webhook,
        JSON.stringify(result.credential_ids ?? {}),
        JSON.stringify(result.workflow),
      ],
    );

    return NextResponse.json({
      ok: true,
      saved: saved.rows[0],
      ...result,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to deploy workflow via n8n Factory.",
      },
      { status: 502 },
    );
  }
}
