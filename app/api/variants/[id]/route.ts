import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getActiveWorkspace } from "@/lib/workspace";

interface PatchVariantBody {
  content?: string;
  social_account_id?: string | null;
  scheduled_at?: string | null;
  status?: "draft" | "scheduled" | "processing" | "published" | "failed";
  publish_now?: boolean;
}

interface SocialAccountSecretRow {
  id: string;
  platform: "linkedin" | "x";
  platform_user_id: string;
  access_token: string;
}

async function publishToLinkedIn(
  account: SocialAccountSecretRow,
  text: string,
): Promise<string> {
  const authorUrn = account.platform_user_id.startsWith("urn:li:")
    ? account.platform_user_id
    : `urn:li:person:${account.platform_user_id}`;

  const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${account.access_token}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify({
      author: authorUrn,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text },
          shareMediaCategory: "NONE",
        },
      },
      visibility: {
        "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
      },
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(
      `LinkedIn API error (${res.status}): ${errBody.slice(0, 240)}`,
    );
  }

  const headerId = res.headers.get("x-restli-id");
  const json = (await res.json().catch(() => ({}))) as { id?: string };
  return headerId || json.id || "published";
}

async function publishToX(
  account: SocialAccountSecretRow,
  text: string,
): Promise<string> {
  const res = await fetch("https://api.twitter.com/2/tweets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${account.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text: text.slice(0, 280) }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`X API error (${res.status}): ${errBody.slice(0, 240)}`);
  }

  const json = (await res.json().catch(() => ({}))) as {
    data?: { id?: string };
  };
  return json.data?.id || "published";
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getActiveWorkspace();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.workspace) {
    return NextResponse.json({ error: "No workspace found" }, { status: 403 });
  }

  const { id } = await context.params;
  let body: PatchVariantBody;
  try {
    body = (await request.json()) as PatchVariantBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const content = (body.content ?? "").trim();
  const socialAccountId = body.social_account_id || null;

  // Verify the chosen social account belongs strictly to this workspace
  let account: SocialAccountSecretRow | null = null;
  if (socialAccountId) {
    const accRes = await query<SocialAccountSecretRow>(
      `SELECT id, platform, platform_user_id, access_token
         FROM social_accounts
        WHERE id = $1 AND workspace_id = $2
        LIMIT 1`,
      [socialAccountId, ctx.workspace.id],
    );
    account = accRes.rows[0] ?? null;
    if (!account) {
      return NextResponse.json(
        { error: "Selected social account does not belong to your workspace." },
        { status: 403 },
      );
    }
  }

  // Immediate direct publishing path
  if (body.publish_now) {
    if (!account) {
      return NextResponse.json(
        { error: "Select one of your connected accounts before publishing." },
        { status: 400 },
      );
    }

    try {
      const externalId =
        account.platform === "linkedin"
          ? await publishToLinkedIn(account, content)
          : await publishToX(account, content);

      const published = await query(
        `UPDATE post_variants
            SET content = $1,
                social_account_id = $2,
                status = 'published',
                published_at = now(),
                external_post_id = $3,
                error_message = NULL
          WHERE id = $4 AND workspace_id = $5
          RETURNING *`,
        [content, account.id, externalId, id, ctx.workspace.id],
      );

      if (!published.rows[0]) {
        return NextResponse.json({ error: "Variant not found" }, { status: 404 });
      }

      return NextResponse.json({ variant: published.rows[0] });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to publish post";
      const failed = await query(
        `UPDATE post_variants
            SET content = $1,
                social_account_id = $2,
                status = 'failed',
                error_message = $3
          WHERE id = $4 AND workspace_id = $5
          RETURNING *`,
        [content, account.id, msg, id, ctx.workspace.id],
      );
      return NextResponse.json(
        { error: msg, variant: failed.rows[0] ?? null },
        { status: 502 },
      );
    }
  }

  const allowedStatus = new Set(["draft", "scheduled"]);
  const nextStatus =
    body.status && allowedStatus.has(body.status) ? body.status : "draft";

  const updated = await query(
    `UPDATE post_variants
        SET content = $1,
            social_account_id = $2,
            scheduled_at = $3,
            status = $4,
            error_message = NULL
      WHERE id = $5 AND workspace_id = $6
      RETURNING *`,
    [
      content,
      socialAccountId,
      body.scheduled_at || null,
      nextStatus,
      id,
      ctx.workspace.id,
    ],
  );

  if (!updated.rows[0]) {
    return NextResponse.json({ error: "Variant not found" }, { status: 404 });
  }

  return NextResponse.json({ variant: updated.rows[0] });
}
