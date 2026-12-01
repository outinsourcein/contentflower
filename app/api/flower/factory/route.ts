import { NextResponse } from "next/server";
import { ensureUserWorkflowsTable, query } from "@/lib/db";
import { deployUserWorkflowViaFactory } from "@/lib/flower/n8n-client";
import { deployUserWorkflowSchema } from "@/lib/flower/workflows";
import { getActiveWorkspace } from "@/lib/workspace";

export const MAX_WORKFLOWS_PER_USER = 3;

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
      WHERE workspace_id = $1 AND user_id = $2
      ORDER BY updated_at DESC
      LIMIT 25`,
    [ctx.workspace.id, ctx.user.id],
  );

  return NextResponse.json({
    workflows: res.rows,
    limit: MAX_WORKFLOWS_PER_USER,
    remaining: Math.max(0, MAX_WORKFLOWS_PER_USER - res.rows.length),
  });
}

export async function POST(request: Request) {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.workspace) {
    return NextResponse.json({ error: "No workspace found" }, { status: 403 });
  }

  await ensureUserWorkflowsTable();

  // Enforce strict per-user workflow quota (max 3 workflows per user)
  const countRes = await query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt
       FROM user_workflows
      WHERE workspace_id = $1 AND user_id = $2`,
    [ctx.workspace.id, ctx.user.id],
  );
  const currentCount = Number(countRes.rows[0]?.cnt ?? 0);
  if (currentCount >= MAX_WORKFLOWS_PER_USER) {
    return NextResponse.json(
      {
        error: `Workflow limit reached (${currentCount}/${MAX_WORKFLOWS_PER_USER}). Delete an existing workflow before creating a new one.`,
      },
      { status: 403 },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawBody = body as Record<string, unknown>;

  // Automatically bind the authenticated user's own connected LinkedIn/X tokens
  // from social_accounts so each user's workflow uses ONLY their own isolated account.
  const userAccounts = await query<{
    platform: "linkedin" | "x";
    access_token: string;
  }>(
    `SELECT platform, access_token
       FROM social_accounts
      WHERE workspace_id = $1
      ORDER BY created_at DESC`,
    [ctx.workspace.id],
  );

  const userLinkedInToken = userAccounts.rows.find(
    (a) => a.platform === "linkedin",
  )?.access_token;
  const userXToken = userAccounts.rows.find(
    (a) => a.platform === "x",
  )?.access_token;

  const incomingCreds =
    (rawBody.credentials as Record<string, unknown> | undefined) ?? {};

  const isolatedCredentials = {
    ...incomingCreds,
    linkedin:
      incomingCreds.linkedin ??
      (userLinkedInToken ? { accessToken: userLinkedInToken } : undefined),
    x:
      incomingCreds.x ??
      (userXToken ? { bearerToken: userXToken } : undefined),
  };

  // Identity ALWAYS comes from the verified session user — never from the request body
  const mergedPayload = {
    ...rawBody,
    user_id: ctx.user.id,
    user_name: ctx.workspace.name || ctx.user.email.split("@")[0],
    credentials: isolatedCredentials,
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
      limit: MAX_WORKFLOWS_PER_USER,
      remaining: Math.max(0, MAX_WORKFLOWS_PER_USER - (currentCount + 1)),
      ...result,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to deploy workflow.",
      },
      { status: 502 },
    );
  }
}

export async function DELETE(request: Request) {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.workspace) {
    return NextResponse.json({ error: "No workspace found" }, { status: 403 });
  }

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  await ensureUserWorkflowsTable();
  await query(
    `DELETE FROM user_workflows
      WHERE id = $1 AND workspace_id = $2 AND user_id = $3`,
    [id, ctx.workspace.id, ctx.user.id],
  );

  return NextResponse.json({ ok: true });
}
