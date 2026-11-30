import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getActiveWorkspace } from "@/lib/workspace";

interface GeneratePostBody {
  content?: string;
  client_id?: string | null;
}

interface GeneratedVariants {
  linkedin: string;
  x: string;
}

async function generateWithGemini(params: {
  idea: string;
  brandName: string;
  toneOfVoice: string;
  targetAudience: string;
  forbiddenWords: string[];
  linkedinGuidelines: string;
  xGuidelines: string;
}): Promise<GeneratedVariants> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const systemPrompt = [
    "You are an expert social media ghostwriter.",
    params.brandName ? `Brand: ${params.brandName}` : "",
    params.toneOfVoice ? `Tone of voice: ${params.toneOfVoice}` : "",
    params.targetAudience ? `Target audience (ICP): ${params.targetAudience}` : "",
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
    "Return valid JSON with exactly two string keys: 'linkedin' and 'x'.",
    "Ensure 'x' is strictly 280 characters or fewer.",
  ]
    .filter(Boolean)
    .join("\n");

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
            parts: [{ text: `Turn this idea into LinkedIn and X posts:\n\n${params.idea}` }],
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
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 300)}`);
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

  const supabase = await createClient();
  const { data: post, error: insertError } = await supabase
    .from("posts")
    .insert({
      workspace_id: ctx.workspace.id,
      client_id: clientId,
      source_idea: content,
      status: "generating",
    })
    .select("id")
    .single();

  if (insertError || !post) {
    return NextResponse.json(
      { error: insertError?.message ?? "Failed to create post" },
      { status: 500 },
    );
  }

  // Primary path: direct Gemini generation (no n8n required)
  if (process.env.GEMINI_API_KEY) {
    try {
      const brandQuery = supabase
        .from("brand_configs")
        .select("*")
        .eq("workspace_id", ctx.workspace.id);

      const { data: brand } = clientId
        ? await brandQuery.eq("client_id", clientId).maybeSingle()
        : await brandQuery.is("client_id", null).maybeSingle();

      const generated = await generateWithGemini({
        idea: content,
        brandName: brand?.brand_name ?? "",
        toneOfVoice: brand?.tone_of_voice ?? "",
        targetAudience: brand?.target_audience ?? "",
        forbiddenWords: brand?.forbidden_words ?? [],
        linkedinGuidelines: brand?.linkedin_guidelines ?? "",
        xGuidelines: brand?.x_guidelines ?? "",
      });

      const { error: variantsError } = await supabase
        .from("post_variants")
        .insert([
          {
            post_id: post.id,
            workspace_id: ctx.workspace.id,
            platform: "linkedin",
            content: generated.linkedin,
            status: "draft",
          },
          {
            post_id: post.id,
            workspace_id: ctx.workspace.id,
            platform: "x",
            content: generated.x,
            status: "draft",
          },
        ]);

      if (variantsError) {
        throw new Error(variantsError.message);
      }

      await supabase
        .from("posts")
        .update({ status: "ready", error_message: null })
        .eq("id", post.id);

      return NextResponse.json({ post_id: post.id }, { status: 202 });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to generate with Gemini";
      await supabase
        .from("posts")
        .update({ status: "failed", error_message: msg })
        .eq("id", post.id);

      return NextResponse.json({ post_id: post.id, error: msg }, { status: 500 });
    }
  }

  // Fallback path: n8n webhook if GEMINI_API_KEY is not set
  const webhookUrl = process.env.N8N_GENERATE_WEBHOOK_URL;
  const webhookSecret = process.env.N8N_WEBHOOK_SECRET ?? "";

  if (!webhookUrl) {
    await supabase
      .from("posts")
      .update({
        status: "failed",
        error_message:
          "Neither GEMINI_API_KEY nor N8N_GENERATE_WEBHOOK_URL is configured",
      })
      .eq("id", post.id);

    return NextResponse.json(
      { error: "Configure GEMINI_API_KEY (or N8N_GENERATE_WEBHOOK_URL)" },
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
        await supabase
          .from("posts")
          .update({
            status: "failed",
            error_message: `n8n webhook returned ${res.status}: ${text.slice(0, 200)}`,
          })
          .eq("id", post.id);
      }
    })
    .catch(async (err: unknown) => {
      const msg =
        err instanceof Error ? err.message : "Failed to reach n8n webhook";
      await supabase
        .from("posts")
        .update({ status: "failed", error_message: msg })
        .eq("id", post.id);
    });

  return NextResponse.json({ post_id: post.id }, { status: 202 });
}
