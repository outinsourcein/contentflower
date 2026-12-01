import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import type { Database } from "@/lib/types/database";
import { getActiveWorkspace } from "@/lib/workspace";
import { BrandConfigForm } from "./brand-config-form";

type BrandConfig = Database["public"]["Tables"]["brand_configs"]["Row"];

export default async function BrandPage() {
  const ctx = await getActiveWorkspace();
  if (!ctx) redirect("/login");
  if (!ctx.workspace) return null;

  const res = await query<BrandConfig>(
    `SELECT * FROM brand_configs
      WHERE workspace_id = $1 AND client_id IS NULL
      LIMIT 1`,
    [ctx.workspace.id],
  );
  const config = res.rows[0] ?? null;

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
      <h1 className="text-lg font-semibold text-zinc-900">Brand Voice</h1>
      <p className="mt-1 text-sm text-zinc-600">
        Define your brand tone, ICP, forbidden words, and platform rules.
        ContentFlow loads these automatically when generating posts.
      </p>
      <BrandConfigForm workspaceId={ctx.workspace.id} initialConfig={config} />
    </section>
  );
}
