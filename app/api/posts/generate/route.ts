import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getActiveWorkspace } from "@/lib/workspace";

interface GeneratePostBody {
  content?: string;
  client_id?: string | null;
}

interface GeneratedVariants {
  linkedin: string;
  x: string;
}

interface BrandConfigRow {
  brand_name: string;
  tone_of_voice: string;
  target_audience: string;
  forbidden_words: string[];
  linkedin_guidelines: string;
  x_guidelines: string;
}

interface PromptParams {
  idea: string;
  brandName: string;
  toneOfVoice: string;
  targetAudience: string;
  forbiddenWords: string[];
  linkedinGuidelines: string;
  xGuidelines: string;
}

function buildSystemPrompt(params: PromptParams): string {
  return [
    "You are an expert social media ghostwriter.",
    params.brandName ? `Brand: ${params.brandName}` : "",
    params.toneOfVoice ? `Tone of voice: ${params.toneOfVoice}` : "",
    params.targetAudience
      ? `Target audience (ICP): ${params.targetAudience}`
      : "",
    params.forbiddenWords.length > 0
      ? `NEVER use these words: ${params.forbiddenWords.join(", ")}`
      : "",
    `LinkedIn guidelines: ${
      params.linkedinGuidelines ||
      "Write a strong 1-line hook, short scannable paragraphs or bullets, and a clear takeaway."
    }`,
    `X guidelines: ${
      params.xGuidelines ||
      "Write a single punchy tweet strictly 280 characters or fewer."
    }`,
    "Return ONLY valid JSON with exactly two string keys: 'linkedin' and 'x'.",
    "Ensure 'x' is strictly 280 characters or fewer.",
  ]
    .filter(Boolean)
    .join("\n");
}

async function generateWithGemini(
  params: PromptParams,
): Promise<GeneratedVariants> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const systemPrompt = buildSystemPrompt(params);

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Turn this idea into LinkedIn and X posts:\n\n${params.idea}`,
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              linkedin: { type: "STRING" },
              x: { type: "STRING" },
            },
            required: ["linkedin", "x"],
          },
        },
      }),
    },
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Gemini API error (${res.status}): ${errText.slice(0, 300)}`,
    );
  }

  const payload = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Gemini returned an empty response");
  }

  const parsed = JSON.parse(rawText) as Partial<GeneratedVariants>;
  if (!parsed.linkedin || !parsed.x) {
    throw new Error("Gemini response missing linkedin or x fields");
  }

  return {
    linkedin: parsed.linkedin.trim(),
    x: parsed.x.trim().slice(0, 280),
  };
}

async function generateWithOllama(
  params: PromptParams,
): Promise<GeneratedVariants> {
  const baseUrl = (
    process.env.OLLAMA_BASE_URL || "http://contentflow-ollama:11434"
  ).replace(/\/+$/, "");
  const model = process.env.OLLAMA_MODEL || "qwen2.5:3b";
  const systemPrompt = buildSystemPrompt(params);

  const res = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      format: "json",
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `Turn this idea into LinkedIn and X posts:\n\n${params.idea}`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Ollama error (${res.status}): ${errText.slice(0, 300)}`,
    );
  }

  const payload = (await res.json()) as {
    message?: { content?: string };
  };

  const rawText = payload.message?.content?.trim();
  if (!rawText) {
    throw new Error("Ollama returned an empty response");
  }

  const parsed = JSON.parse(rawText) as Partial<GeneratedVariants>;
  if (!parsed.linkedin || !parsed.x) {
    throw new Error("Ollama response missing linkedin or x fields");
  }

  return {
    linkedin: String(parsed.linkedin).trim(),
    x: String(parsed.x).trim().slice(0, 280),
  };
}

export async function POST(request: Request) {
  const ctx = await getActiveWorkspace();

  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!ctx.workspace) {
    return NextResponse.json(
      { error: "No workspace found for user" },
      { status: 403 },
    );
  }

  if (!ctx.hasActiveSubscription) {
    return NextResponse.json(
      {
        error:
          "An active or trialing subscription is required to generate posts",
      },
      { status: 402 },
    );
  }

  let body: GeneratePostBody;
  try {
    body = (await request.json()) as GeneratePostBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const content = body.content?.trim();
  const clientId = body.client_id ?? null;

  if (!content) {
    return NextResponse.json(
      { error: "content is required" },
      { status: 400 },
    );
  }

  const postRes = await query<{ id: string }>(
    `INSERT INTO posts (workspace_id, client_id, source_idea, status)
     VALUES ($1, $2, $3, 'generating')
     RETURNING id`,
    [ctx.workspace.id, clientId, content],
  );

  const post = postRes.rows[0];
  if (!post) {
    return NextResponse.json(
      { error: "Failed to create post" },
      { status: 500 },
    );
  }

  const useGemini =
    Boolean(process.env.GEMINI_API_KEY) &&
    process.env.AI_PROVIDER !== "ollama";
  const useOllama = Boolean(process.env.OLLAMA_BASE_URL) && !useGemini;

  if (useGemini || useOllama) {
    try {
      const brandRes = clientId
        ? await query<BrandConfigRow>(
            `SELECT brand_name, tone_of_voice, target_audience, forbidden_words, linkedin_guidelines, x_guidelines
               FROM brand_configs
              WHERE workspace_id = $1 AND client_id = $2
              LIMIT 1`,
            [ctx.workspace.id, clientId],
          )
        : await query<BrandConfigRow>(
            `SELECT brand_name, tone_of_voice, target_audience, forbidden_words, linkedin_guidelines, x_guidelines
               FROM brand_configs
              WHERE workspace_id = $1 AND client_id IS NULL
              LIMIT 1`,
            [ctx.workspace.id],
          );

      const brand = brandRes.rows[0];
      const promptParams: PromptParams = {
        idea: content,
        brandName: brand?.brand_name ?? "",
        toneOfVoice: brand?.tone_of_voice ?? "",
        targetAudience: brand?.target_audience ?? "",
        forbiddenWords: brand?.forbidden_words ?? [],
        linkedinGuidelines: brand?.linkedin_guidelines ?? "",
        xGuidelines: brand?.x_guidelines ?? "",
      };

      const generated = useGemini
        ? await generateWithGemini(promptParams)
        : await generateWithOllama(promptParams);

      await query(
        `INSERT INTO post_variants (post_id, workspace_id, platform, content, status)
         VALUES ($1, $2, 'linkedin', $3, 'draft'),
                ($1, $2, 'x', $4, 'draft')`,
        [post.id, ctx.workspace.id, generated.linkedin, generated.x],
      );

      await query(
        `UPDATE posts SET status = 'ready', error_message = NULL WHERE id = $1`,
        [post.id],
      );

      return NextResponse.json({ post_id: post.id }, { status: 202 });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : useGemini
            ? "Failed to generate with Gemini"
            : "Failed to generate with Ollama";
      await query(
        `UPDATE posts SET status = 'failed', error_message = $1 WHERE id = $2`,
        [msg, post.id],
      );

      return NextResponse.json({ post_id: post.id, error: msg }, { status: 500 });
    }
  }

  // Fallback path: n8n webhook if neither Gemini nor Ollama is configured
  const webhookUrl = process.env.N8N_GENERATE_WEBHOOK_URL;
  const webhookSecret = process.env.N8N_WEBHOOK_SECRET ?? "";

  if (!webhookUrl) {
    await query(
      `UPDATE posts SET status = 'failed', error_message = $1 WHERE id = $2`,
      [
        "Configure OLLAMA_BASE_URL, GEMINI_API_KEY, or N8N_GENERATE_WEBHOOK_URL",
        post.id,
      ],
    );

    return NextResponse.json(
      {
        error:
          "Configure OLLAMA_BASE_URL, GEMINI_API_KEY, or N8N_GENERATE_WEBHOOK_URL",
      },
      { status: 500 },
    );
  }

  void fetch(webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Webhook-Secret": webhookSecret,
    },
    body: JSON.stringify({
      post_id: post.id,
      workspace_id: ctx.workspace.id,
      client_id: clientId,
      content,
    }),
  })
    .then(async (res) => {
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        await query(
          `UPDATE posts SET status = 'failed', error_message = $1 WHERE id = $2`,
          [`n8n webhook returned ${res.status}: ${text.slice(0, 200)}`, post.id],
        );
      }
    })
    .catch(async (err: unknown) => {
      const msg =
        err instanceof Error ? err.message : "Failed to reach n8n webhook";
      await query(
        `UPDATE posts SET status = 'failed', error_message = $1 WHERE id = $2`,
        [msg, post.id],
      );
    });

  return NextResponse.json({ post_id: post.id }, { status: 202 });
}
