import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  deployUserWorkflowViaFactory,
  deployWorkflow,
  getExecutionSummary,
  triggerWebhook,
} from "../lib/flower/n8n-client";
import {
  saveTenantConfig,
  tenantConfigSchema,
} from "../lib/flower/workflow-config";
import {
  compileWorkflow,
  contentFlows,
  deployUserWorkflowSchema,
  jobPlans,
  n8nWorkflowSchema,
  workflowCards,
  workflowInputSchema,
} from "../lib/flower/workflows";

const server = new McpServer({
  name: "contentflow-flower-mcp",
  version: "1.0.0",
});

server.registerTool(
  "list_job_plans",
  {
    description: "List available workflow personas and starter flows.",
    inputSchema: { category: z.string().optional() },
  },
  async ({ category }) => {
    const plans = category
      ? jobPlans.filter(
          (plan) =>
            plan.id === category ||
            plan.name.toLowerCase().includes(category.toLowerCase()),
        )
      : jobPlans;
    return {
      content: [{ type: "text", text: JSON.stringify({ plans, contentFlows }) }],
    };
  },
);

server.registerTool(
  "inspect_workflow_cards",
  {
    description:
      "Convert workflow settings into friendly, user-readable step cards.",
    inputSchema: { input: workflowInputSchema },
  },
  async ({ input }) => ({
    content: [{ type: "text", text: JSON.stringify(workflowCards(input)) }],
  }),
);

server.registerTool(
  "compose_or_modify_workflow",
  {
    description:
      "Compile a validated, importable n8n workflow from selected plan settings.",
    inputSchema: { input: workflowInputSchema },
  },
  async ({ input }) => ({
    content: [
      {
        type: "text",
        text: JSON.stringify({
          workflow: compileWorkflow(input),
          cards: workflowCards(input),
        }),
      },
    ],
  }),
);

server.registerTool(
  "deploy_user_workflow",
  {
    description:
      "Provision isolated n8n credentials, compile a multi-channel workflow, and activate the user's webhook.",
    inputSchema: deployUserWorkflowSchema.shape,
  },
  async (input) => {
    try {
      const result = await deployUserWorkflowViaFactory(input);
      return {
        content: [{ type: "text", text: JSON.stringify({ ok: true, ...result }) }],
      };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text:
              error instanceof Error
                ? error.message
                : "Failed to deploy user workflow.",
          },
        ],
      };
    }
  },
);

server.registerTool(
  "configure_user_inputs",
  {
    description: "Validate non-secret tenant preferences for the MCP process.",
    inputSchema: {
      userId: z.string().min(1).max(100),
      workflowId: z.string().min(1).max(100),
      config: tenantConfigSchema.shape.config,
    },
  },
  async (input) => ({
    content: [{ type: "text", text: JSON.stringify(saveTenantConfig(input)) }],
  }),
);

server.registerTool(
  "deploy_to_n8n",
  {
    description:
      "Create and activate an n8n workflow using server-side N8N_BASE_URL and N8N_API_KEY.",
    inputSchema: { workflow: z.record(z.string(), z.unknown()) },
  },
  async ({ workflow }) => {
    try {
      const parsed = n8nWorkflowSchema.parse(workflow);
      const result = await deployWorkflow(parsed);
      return { content: [{ type: "text", text: JSON.stringify(result) }] };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text:
              error instanceof Error
                ? error.message
                : "Workflow deployment failed.",
          },
        ],
      };
    }
  },
);

server.registerTool(
  "trigger_user_workflow",
  {
    description:
      "Send a payload to a dedicated user execution webhook URL or default N8N_WEBHOOK_URL.",
    inputSchema: {
      webhookUrl: z.string().url().optional(),
      payload: z.record(z.string(), z.unknown()),
    },
  },
  async ({ webhookUrl, payload }) => {
    const targetUrl = webhookUrl || process.env.N8N_WEBHOOK_URL;
    if (!targetUrl) {
      return {
        isError: true,
        content: [
          { type: "text", text: "No webhookUrl or N8N_WEBHOOK_URL configured." },
        ],
      };
    }
    try {
      const result = await triggerWebhook(targetUrl, payload);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              status: "submitted",
              webhookUrl: targetUrl,
              result,
            }),
          },
        ],
      };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text:
              error instanceof Error
                ? error.message
                : "Workflow trigger failed.",
          },
        ],
      };
    }
  },
);

server.registerTool(
  "get_execution_summary",
  {
    description:
      "Fetch an n8n execution and translate its status into a friendly summary.",
    inputSchema: { executionId: z.string().min(1) },
  },
  async ({ executionId }) => {
    try {
      const summary = await getExecutionSummary(executionId);
      return { content: [{ type: "text", text: JSON.stringify(summary) }] };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text:
              error instanceof Error
                ? error.message
                : "Execution summary lookup failed.",
          },
        ],
      };
    }
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
