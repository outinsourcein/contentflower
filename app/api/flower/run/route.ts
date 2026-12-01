import { NextResponse } from "next/server";
import { z } from "zod";
import { triggerWebhook } from "@/lib/flower/n8n-client";
import { workflowInputSchema } from "@/lib/flower/workflows";
import { getActiveWorkspace } from "@/lib/workspace";

const runRequestSchema = z.object({
  mode: z.enum(["sandbox", "live"]),
  workflow: workflowInputSchema,
  userExecutionWebhook: z.string().url().optional(),
  payload: z.object({
    topic: z.string().max(500),
    instructions: z.string().max(2000),
  }),
});

export async function POST(request: Request) {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = runRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid workflow run request." },
      { status: 400 },
    );
  }

  const { mode, workflow, userExecutionWebhook, payload } = parsed.data;

  if (mode === "live") {
    const webhookUrl = userExecutionWebhook || process.env.N8N_WEBHOOK_URL;
    if (!webhookUrl) {
      return NextResponse.json(
        {
          error:
            "Live mode requires a deployed webhook. Deploy your workflow first or set N8N_WEBHOOK_URL.",
        },
        { status: 503 },
      );
    }
    try {
      const result = await triggerWebhook(webhookUrl, {
        ...payload,
        ...workflow,
        workspace_id: ctx.workspace?.id,
      });
      return NextResponse.json({
        mode,
        status: "submitted",
        webhookUrl,
        result,
      });
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Could not reach the n8n webhook.",
        },
        { status: 502 },
      );
    }
  }

  return NextResponse.json({
    mode,
    runId: crypto.randomUUID(),
    status: "simulated",
    results: workflow.platforms.map((platform, index) => ({
      platform,
      status: "preview_ready",
      message: `Prepared ${platform} draft using tone: ${workflow.instructions || "Workspace Brand Voice"}.`,
      delayMs: 220 + index * 120,
    })),
  });
}
