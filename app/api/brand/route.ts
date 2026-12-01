import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getActiveWorkspace } from "@/lib/workspace";

interface BrandBody {
  brand_name?: string;
  tone_of_voice?: string;
  target_audience?: string;
  forbidden_words?: string[];
  linkedin_guidelines?: string;
  x_guidelines?: string;
}

export async function PUT(request: Request) {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.workspace) {
    return NextResponse.json({ error: "No workspace found" }, { status: 403 });
  }

  let body: BrandBody;
  try {
    body = (await request.json()) as BrandBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const brandName = (body.brand_name ?? "").trim();
  const toneOfVoice = (body.tone_of_voice ?? "").trim();
  const targetAudience = (body.target_audience ?? "").trim();
  const forbiddenWords = Array.isArray(body.forbidden_words)
    ? body.forbidden_words.map((w) => String(w).trim()).filter(Boolean)
    : [];
  const linkedinGuidelines = (body.linkedin_guidelines ?? "").trim();
  const xGuidelines = (body.x_guidelines ?? "").trim();

  const existing = await query<{ id: string }>(
    `SELECT id FROM brand_configs
      WHERE workspace_id = $1 AND client_id IS NULL
      LIMIT 1`,
    [ctx.workspace.id],
  );

  if (existing.rows[0]) {
    const updated = await query(
      `UPDATE brand_configs
          SET brand_name = $1,
              tone_of_voice = $2,
              target_audience = $3,
              forbidden_words = $4,
              linkedin_guidelines = $5,
              x_guidelines = $6
        WHERE id = $7 AND workspace_id = $8
        RETURNING *`,
      [
        brandName,
        toneOfVoice,
        targetAudience,
        forbiddenWords,
        linkedinGuidelines,
        xGuidelines,
        existing.rows[0].id,
        ctx.workspace.id,
      ],
    );
    return NextResponse.json({ config: updated.rows[0] });
  }

  const inserted = await query(
    `INSERT INTO brand_configs (
       workspace_id, brand_name, tone_of_voice, target_audience,
       forbidden_words, linkedin_guidelines, x_guidelines
     ) VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      ctx.workspace.id,
      brandName,
      toneOfVoice,
      targetAudience,
      forbiddenWords,
      linkedinGuidelines,
      xGuidelines,
    ],
  );

  return NextResponse.json({ config: inserted.rows[0] }, { status: 201 });
}
