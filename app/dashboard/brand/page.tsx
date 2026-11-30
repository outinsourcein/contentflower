import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getActiveWorkspace } from "@/lib/workspace";
import { BrandConfigForm } from "./brand-config-form";

export default async function BrandPage() {
  const ctx = await getActiveWorkspace();
  if (!ctx) redirect("/login");
  if (!ctx.workspace) return null;

  const supabase = await createClient();
  const { data: config } = await supabase
    .from("brand_configs")
    .select("*")
    .eq("workspace_id", ctx.workspace.id)
    .is("client_id", null)
    .maybeSingle();

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
      <h1 className="text-lg font-semibold text-zinc-900">Brand Voice</h1>
      <p className="mt-1 text-sm text-zinc-600">
        Define your brand tone, ICP, forbidden words, and platform rules. n8n
        loads these automatically when generating posts.
      </p>
      <BrandConfigForm workspaceId={ctx.workspace.id} initialConfig={config} />
    </section>
  );
}
