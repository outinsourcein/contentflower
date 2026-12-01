import { randomUUID } from "node:crypto";
import { z } from "zod";

export const platformSchema = z.enum([
  "instagram",
  "tiktok",
  "x",
  "linkedin",
  "youtube",
  "facebook",
  "telegram",
]);

export const workflowInputSchema = z.object({
  planId: z.string().default("content-creator"),
  flowId: z.string().default("omni-publisher"),
  platforms: z.array(platformSchema).min(1).max(7).default(["instagram", "tiktok", "x", "linkedin"]),
  instructions: z.string().max(2000).default(""),
  schedule: z.enum(["now", "schedule", "approval"]).default("now"),
  topic: z.string().max(500).default(""),
});

export const deployUserWorkflowSchema = z.object({
  user_id: z.string().min(1).max(120).default("usr_99481"),
  user_name: z.string().min(1).max(120).default("Sarah"),
  job_plan: z.string().min(1).max(120).default("content_creator"),
  requirements: z.object({
    platforms: z.array(platformSchema).min(1).max(7).default(["instagram", "x", "linkedin", "telegram"]),
    brand_tone: z.string().max(2000).default("Witty, educational, uses bullet points and 3 hashtags"),
    schedule_cron: z.string().max(100).default("0 18 * * *"),
    approval_required: z.boolean().default(false),
  }),
  credentials: z
    .object({
      telegram: z
        .object({
          botToken: z.string().optional(),
          chatId: z.string().optional(),
        })
        .optional(),
      x: z
        .object({
          bearerToken: z.string().optional(),
        })
        .optional(),
      instagram: z
        .object({
          accessToken: z.string().optional(),
          igUserId: z.string().optional(),
        })
        .optional(),
      linkedin: z
        .object({
          accessToken: z.string().optional(),
        })
        .optional(),
    })
    .default({}),
});

export type Platform = z.infer<typeof platformSchema>;
export type WorkflowInput = z.infer<typeof workflowInputSchema>;
export type DeployUserWorkflowPayload = z.infer<typeof deployUserWorkflowSchema>;

export interface InjectedCredentialMap {
  telegram?: { id: string; name: string };
  x?: { id: string; name: string };
  instagram?: { id: string; name: string };
  linkedin?: { id: string; name: string };
}

export const platforms: Array<{
  id: Platform;
  name: string;
  shortName: string;
  color: string;
}> = [
  { id: "instagram", name: "Instagram", shortName: "IG", color: "#e66886" },
  { id: "tiktok", name: "TikTok", shortName: "TK", color: "#24242b" },
  { id: "x", name: "X", shortName: "𝕏", color: "#28282e" },
  { id: "linkedin", name: "LinkedIn", shortName: "in", color: "#4385d5" },
  { id: "youtube", name: "YouTube", shortName: "YT", color: "#eb5757" },
  { id: "facebook", name: "Facebook", shortName: "f", color: "#4385d5" },
  { id: "telegram", name: "Telegram", shortName: "TG", color: "#37a8db" },
];

export const jobPlans = [
  {
    id: "content-creator",
    name: "Content Creator",
    description: "Set up one idea for your selected channels.",
    icon: "✳",
    status: "ready",
  },
  {
    id: "ecommerce",
    name: "E-commerce Seller",
    description: "Product stories and customer updates.",
    icon: "▣",
    status: "ready",
  },
  {
    id: "freelancer",
    name: "Freelancer & Agency",
    description: "Turn client briefs into polished work.",
    icon: "◈",
    status: "ready",
  },
  {
    id: "researcher",
    name: "AI Researcher",
    description: "Summarize ideas into useful updates.",
    icon: "⌕",
    status: "ready",
  },
  {
    id: "custom",
    name: "Build with AI",
    description: "Describe a workflow you have in mind.",
    icon: "✧",
    status: "ready",
  },
] as const;

export const contentFlows = [
  {
    id: "omni-publisher",
    name: "Omni-channel starter",
    detail: "Send one idea to the channels you choose",
    icon: "↗",
  },
  {
    id: "idea-to-script",
    name: "Idea to short-form script",
    detail: "AI-adapted hook, script & channel captions",
    icon: "▶",
  },
  {
    id: "trend-watcher",
    name: "Daily idea catcher",
    detail: "Scheduled cron + automated channel publishing",
    icon: "◷",
  },
] as const;

export type N8nNode = {
  id: string;
  name: string;
  type: string;
  typeVersion: number;
  position: [number, number];
  parameters: Record<string, unknown>;
  credentials?: Record<string, { id: string; name: string }>;
};

const n8nNodeSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  type: z.string().min(1),
  typeVersion: z.number().positive(),
  position: z.tuple([z.number(), z.number()]),
  parameters: z.record(z.string(), z.unknown()),
  credentials: z
    .record(
      z.string(),
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
      }),
    )
    .optional(),
});

export const n8nWorkflowSchema = z.object({
  name: z.string().min(1),
  nodes: z.array(n8nNodeSchema).min(1),
  connections: z.record(
    z.string(),
    z.object({
      main: z.array(
        z.array(
          z.object({
            node: z.string().min(1),
            type: z.literal("main"),
            index: z.number().int().nonnegative(),
          }),
        ),
      ),
    }),
  ),
  settings: z.object({ executionOrder: z.literal("v1") }),
  active: z.literal(false),
});

export type N8nWorkflow = z.infer<typeof n8nWorkflowSchema>;

export function compileWorkflow(inputValue: unknown): N8nWorkflow {
  const input = workflowInputSchema.parse(inputValue);
  const workflowId = randomUUID();
  const webhookName = "Flower workflow trigger";
  const adapterName = "Prepare channel requests";
  const responseName = "Return workflow status";
  const nodeCode = [
    "const body = $input.first().json.body ?? $input.first().json;",
    `const selectedPlatforms = ${JSON.stringify(input.platforms)};`,
    "return selectedPlatforms.map((platform) => ({ json: { platform, status: 'input_received', topic: body.topic ?? '', instructions: body.instructions ?? '' } }));",
  ].join("\n");

  return {
    name: `Flower - ${input.planId} - ${input.flowId}`,
    nodes: [
      {
        id: randomUUID(),
        name: webhookName,
        type: "n8n-nodes-base.webhook",
        typeVersion: 2,
        position: [240, 280],
        parameters: {
          httpMethod: "POST",
          path: `flower/${workflowId}`,
          responseMode: "responseNode",
          options: {},
        },
      },
      {
        id: randomUUID(),
        name: adapterName,
        type: "n8n-nodes-base.code",
        typeVersion: 2,
        position: [500, 280],
        parameters: { mode: "runOnceForAllItems", jsCode: nodeCode },
      },
      {
        id: randomUUID(),
        name: responseName,
        type: "n8n-nodes-base.respondToWebhook",
        typeVersion: 1.1,
        position: [760, 280],
        parameters: {
          respondWith: "json",
          responseBody: "={{ { ok: true, results: $input.all().map(item => item.json) } }}",
          options: {},
        },
      },
    ],
    connections: {
      [webhookName]: { main: [[{ node: adapterName, type: "main", index: 0 }]] },
      [adapterName]: { main: [[{ node: responseName, type: "main", index: 0 }]] },
    },
    settings: { executionOrder: "v1" },
    active: false,
  };
}

/**
 * Compiles a customized, multi-node n8n workflow for a specific user (`user_id`),
 * injecting isolated n8n Credential IDs (`cred_...`) and AI brand tone prompts.
 */
export function compileUserFactoryWorkflow(
  rawPayload: unknown,
  injectedCredentials: InjectedCredentialMap = {},
): {
  workflow: N8nWorkflow;
  webhookPath: string;
} {
  const payload = deployUserWorkflowSchema.parse(rawPayload);
  const cleanUserId = payload.user_id.replace(/[^a-zA-Z0-9_-]/g, "_");
  const cleanPlan = payload.job_plan.replace(/[^a-zA-Z0-9_-]/g, "_");
  const webhookPath = `run-${cleanUserId}-${cleanPlan}`;

  const webhookNodeName = "User Execution Webhook";
  const aiAdapterNodeName = "AI Prompt & Tone Compiler";
  const respondNodeName = "Return Workflow Execution";

  const adapterCode = [
    "const body = $input.first().json.body ?? $input.first().json;",
    "const topic = body.topic || 'New Creator Post';",
    `const brandTone = ${JSON.stringify(payload.requirements.brand_tone)};`,
    `const platforms = ${JSON.stringify(payload.requirements.platforms)};`,
    `const chatId = ${JSON.stringify(payload.credentials.telegram?.chatId || "@channel")};`,
    `const igUserId = ${JSON.stringify(payload.credentials.instagram?.igUserId || "17841400000")};`,
    "const adaptedPosts = {};",
    "for (const p of platforms) {",
    "  adaptedPosts[p] = `[${p.toUpperCase()} | Tone: ${brandTone}] ${topic}`;",
    "}",
    `return [{ json: { user_id: ${JSON.stringify(payload.user_id)}, user_name: ${JSON.stringify(payload.user_name)}, topic, brandTone, chatId, igUserId, adaptedPosts } }];`,
  ].join("\n");

  const nodes: N8nNode[] = [
    {
      id: randomUUID(),
      name: webhookNodeName,
      type: "n8n-nodes-base.webhook",
      typeVersion: 2,
      position: [220, 300],
      parameters: {
        httpMethod: "POST",
        path: webhookPath,
        responseMode: "responseNode",
        options: {},
      },
    },
    {
      id: randomUUID(),
      name: aiAdapterNodeName,
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [480, 300],
      parameters: {
        mode: "runOnceForAllItems",
        jsCode: adapterCode,
      },
    },
  ];

  const downstreamTargets: Array<{ node: string; type: "main"; index: number }> = [];
  const connections: N8nWorkflow["connections"] = {
    [webhookNodeName]: {
      main: [[{ node: aiAdapterNodeName, type: "main", index: 0 }]],
    },
  };

  let yOffset = 140;

  if (payload.requirements.platforms.includes("telegram")) {
    const tgNodeName = "Publish to Telegram";
    const tgCred = injectedCredentials.telegram
      ? { id: injectedCredentials.telegram.id, name: injectedCredentials.telegram.name }
      : {
          id: "cred_8821",
          name: `[User: ${payload.user_id}] Telegram Account`,
        };
    nodes.push({
      id: randomUUID(),
      name: tgNodeName,
      type: "n8n-nodes-base.telegram",
      typeVersion: 1.2,
      position: [760, yOffset],
      parameters: {
        chatId: "={{ $json.chatId }}",
        text: "={{ $json.adaptedPosts.telegram }}",
      },
      credentials: {
        telegramApi: tgCred,
      },
    });
    downstreamTargets.push({ node: tgNodeName, type: "main", index: 0 });
    connections[tgNodeName] = {
      main: [[{ node: respondNodeName, type: "main", index: 0 }]],
    };
    yOffset += 140;
  }

  if (payload.requirements.platforms.includes("x")) {
    const xNodeName = "Publish to X";
    const xCred = injectedCredentials.x
      ? { id: injectedCredentials.x.id, name: injectedCredentials.x.name }
      : {
          id: "cred_8822",
          name: `[User: ${payload.user_id}] X Account`,
        };
    nodes.push({
      id: randomUUID(),
      name: xNodeName,
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [760, yOffset],
      parameters: {
        method: "POST",
        url: "https://api.twitter.com/2/tweets",
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ { text: $json.adaptedPosts.x } }}",
      },
      credentials: {
        httpHeaderAuth: xCred,
      },
    });
    downstreamTargets.push({ node: xNodeName, type: "main", index: 0 });
    connections[xNodeName] = {
      main: [[{ node: respondNodeName, type: "main", index: 0 }]],
    };
    yOffset += 140;
  }

  if (payload.requirements.platforms.includes("instagram")) {
    const igNodeName = "Publish to Instagram";
    const igCred = injectedCredentials.instagram
      ? { id: injectedCredentials.instagram.id, name: injectedCredentials.instagram.name }
      : {
          id: "cred_8823",
          name: `[User: ${payload.user_id}] Instagram Account`,
        };
    nodes.push({
      id: randomUUID(),
      name: igNodeName,
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [760, yOffset],
      parameters: {
        method: "POST",
        url: "={{ 'https://graph.facebook.com/v19.0/' + $json.igUserId + '/media' }}",
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ { caption: $json.adaptedPosts.instagram } }}",
      },
      credentials: {
        httpHeaderAuth: igCred,
      },
    });
    downstreamTargets.push({ node: igNodeName, type: "main", index: 0 });
    connections[igNodeName] = {
      main: [[{ node: respondNodeName, type: "main", index: 0 }]],
    };
    yOffset += 140;
  }

  nodes.push({
    id: randomUUID(),
    name: respondNodeName,
    type: "n8n-nodes-base.respondToWebhook",
    typeVersion: 1.1,
    position: [1040, 300],
    parameters: {
      respondWith: "json",
      responseBody:
        "={{ { ok: true, user_id: $json.user_id, published_channels: Object.keys($json.adaptedPosts || {}), adaptedPosts: $json.adaptedPosts } }}",
      options: {},
    },
  });

  if (downstreamTargets.length > 0) {
    connections[aiAdapterNodeName] = { main: [downstreamTargets] };
  } else {
    connections[aiAdapterNodeName] = {
      main: [[{ node: respondNodeName, type: "main", index: 0 }]],
    };
  }

  const workflow: N8nWorkflow = {
    name: `[${payload.user_id}] ${payload.user_name} - ${payload.job_plan}`,
    nodes,
    connections,
    settings: { executionOrder: "v1" },
    active: false,
  };

  return { workflow, webhookPath };
}

export function workflowCards(inputValue: unknown) {
  const input = workflowInputSchema.parse(inputValue);
  return [
    {
      id: "trigger",
      title: "Add your idea",
      description: "Start with a topic, caption, or draft.",
      enabled: true,
      platforms: [],
    },
    {
      id: "adapt",
      title: "Route your idea",
      description: "Pass your idea and notes to each selected channel.",
      enabled: true,
      platforms: [],
    },
    {
      id: "publish",
      title: input.schedule === "approval" ? "Prepare for your review" : "Choose where it goes",
      description:
        input.schedule === "approval"
          ? "Your review preference is captured; no approval gate is added yet."
          : input.schedule === "schedule"
            ? "Your schedule preference is captured; add a schedule node in n8n."
            : "Publishing integrations need to be configured in n8n.",
      enabled: true,
      platforms: input.platforms,
    },
  ];
}
