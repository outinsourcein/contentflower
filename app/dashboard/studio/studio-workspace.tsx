"use client";

import { useState } from "react";
import {
  Check,
  Play,
  Rocket,
  Sliders,
  KeyRound,
  Copy,
  CheckCircle2,
  Layers,
  Trash2,
} from "lucide-react";
import {
  jobPlans,
  platforms as platformCatalog,
  type Platform,
} from "@/lib/flower/workflows";

export interface SavedWorkflowRow {
  id: string;
  plan_id: string;
  flow_id: string;
  platforms: string[];
  brand_tone: string;
  schedule_cron: string;
  mode: string;
  n8n_workflow_id: string | null;
  user_execution_webhook: string | null;
  created_at: string;
}

interface RunResultItem {
  platform: string;
  status: string;
  message: string;
}

interface Props {
  workspaceName: string;
  defaultBrandTone: string;
  initialWorkflows: SavedWorkflowRow[];
}

export function StudioWorkspace({
  workspaceName,
  defaultBrandTone,
  initialWorkflows,
}: Props) {
  const [workflows, setWorkflows] = useState<SavedWorkflowRow[]>(initialWorkflows);
  const [selectedPlan, setSelectedPlan] = useState<string>("content-creator");
  const [selectedPlatforms, setSelectedPlatforms] = useState<Platform[]>([
    "linkedin",
    "x",
    "telegram",
  ]);
  const [brandTone, setBrandTone] = useState(defaultBrandTone);
  const [scheduleCron, setScheduleCron] = useState("0 18 * * *");
  const [approvalRequired, setApprovalRequired] = useState(false);

  // Optional isolated channel credentials
  const [showCreds, setShowCreds] = useState(false);
  const [tgToken, setTgToken] = useState("");
  const [tgChat, setTgChat] = useState("");
  const [xToken, setXToken] = useState("");
  const [igToken, setIgToken] = useState("");
  const [igUserId, setIgUserId] = useState("");

  // Deploy & run states
  const [deploying, setDeploying] = useState(false);
  const [deployError, setDeployError] = useState<string | null>(null);
  const [deployNotice, setDeployNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [testTopic, setTestTopic] = useState("");
  const [runningId, setRunningId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [runResults, setRunResults] = useState<RunResultItem[]>([]);
  const [runError, setRunError] = useState<string | null>(null);
  const MAX_WORKFLOWS = 3;
  const limitReached = workflows.length >= MAX_WORKFLOWS;

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(
        `/api/flower/factory?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        setWorkflows((prev) => prev.filter((w) => w.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  function togglePlatform(id: Platform) {
    setSelectedPlatforms((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((p) => p !== id)
          : prev
        : [...prev, id],
    );
  }

  async function handleDeploy() {
    setDeploying(true);
    setDeployError(null);
    setDeployNotice(null);

    try {
      const res = await fetch("/api/flower/factory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_plan: selectedPlan,
          requirements: {
            platforms: selectedPlatforms,
            brand_tone: brandTone,
            schedule_cron: scheduleCron,
            approval_required: approvalRequired,
          },
          credentials: {
            telegram:
              tgToken || tgChat
                ? { botToken: tgToken || undefined, chatId: tgChat || undefined }
                : undefined,
            x: xToken ? { bearerToken: xToken } : undefined,
            instagram:
              igToken || igUserId
                ? {
                    accessToken: igToken || undefined,
                    igUserId: igUserId || undefined,
                  }
                : undefined,
          },
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        mode?: string;
        saved?: SavedWorkflowRow;
        error?: string;
      };

      if (!res.ok || !data.saved) {
        setDeployError(data.error ?? "Failed to deploy workflow.");
      } else {
        setWorkflows((prev) => [data.saved!, ...prev]);
        setDeployNotice(
          `Workflow saved & compiled (${data.mode ?? "ready"}) for ${workspaceName}.`,
        );
        setTgToken("");
        setXToken("");
        setIgToken("");
      }
    } catch {
      setDeployError("Network error while contacting /api/flower/factory.");
    } finally {
      setDeploying(false);
    }
  }

  async function handleRun(wf: SavedWorkflowRow, mode: "sandbox" | "live") {
    setRunningId(wf.id);
    setRunError(null);
    setRunResults([]);

    try {
      const res = await fetch("/api/flower/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          userExecutionWebhook: wf.user_execution_webhook || undefined,
          workflow: {
            planId: wf.plan_id,
            flowId: wf.flow_id,
            platforms: wf.platforms,
            instructions: wf.brand_tone,
            schedule: "now",
            topic: testTopic || "Weekly product update",
          },
          payload: {
            topic: testTopic || "Weekly product update",
            instructions: wf.brand_tone,
          },
        }),
      });

      const data = (await res.json()) as {
        results?: RunResultItem[];
        status?: string;
        error?: string;
      };

      if (!res.ok) {
        setRunError(data.error ?? "Workflow execution failed.");
      } else if (data.results) {
        setRunResults(data.results);
      } else {
        setRunResults([
          {
            platform: "live",
            status: data.status ?? "submitted",
            message: `Triggered webhook: ${wf.user_execution_webhook}`,
          },
        ]);
      }
    } catch {
      setRunError("Network error while running workflow.");
    } finally {
      setRunningId(null);
    }
  }

  function copyWebhook(id: string, url: string) {
    void navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-[#065f46]">
            <Layers className="h-3.5 w-3.5" /> FlowerEngine · Multi-Channel Automation
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0d1f18]">
            Workflow Studio
          </h1>
          <p className="mt-1 text-sm text-[#466156]">
            Build dedicated n8n publishing workflows for {workspaceName}, saved
            permanently in PostgreSQL.
          </p>
        </div>
      </div>

      {/* Builder Card */}
      <section className="rounded-2xl border border-emerald-900/12 bg-white p-6 shadow-sm">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left: Plan + Channels */}
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#466156]">
                1. Choose Workflow Plan
              </label>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {jobPlans.map((plan) => {
                  const active = selectedPlan === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlan(plan.id)}
                      className={`rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-[#0f9d6e] bg-emerald-50/80 ring-2 ring-[#0f9d6e]/20"
                          : "border-emerald-900/10 bg-[#fafdfb] hover:border-emerald-700/30"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-[#0d1f18]">
                          {plan.name}
                        </span>
                        {active && (
                          <Check className="h-4 w-4 text-[#0f9d6e]" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#466156]">
                        {plan.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#466156]">
                2. Target Channels ({selectedPlatforms.length} selected)
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {platformCatalog.map((p) => {
                  const active = selectedPlatforms.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePlatform(p.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[#0f9d6e] bg-[#0f9d6e] text-white shadow-sm"
                          : "border-emerald-900/15 bg-white text-[#2b473b] hover:bg-emerald-50"
                      }`}
                    >
                      <span>{p.shortName}</span>
                      <span>{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Tone, Schedule & Optional Credentials */}
          <div className="space-y-4">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#466156]">
                <Sliders className="h-3.5 w-3.5" /> 3. Brand Tone (synced from Brand Voice)
              </label>
              <textarea
                rows={3}
                value={brandTone}
                onChange={(e) => setBrandTone(e.target.value)}
                className="mt-2 block w-full rounded-xl border border-emerald-900/15 bg-[#fafdfb] px-3.5 py-2.5 text-sm text-[#0d1f18] focus:border-[#0f9d6e] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#466156]">
                  Cron Schedule
                </label>
                <input
                  type="text"
                  value={scheduleCron}
                  onChange={(e) => setScheduleCron(e.target.value)}
                  placeholder="0 18 * * *"
                  className="mt-1.5 block w-full rounded-xl border border-emerald-900/15 bg-[#fafdfb] px-3 py-2 text-sm text-[#0d1f18] focus:border-[#0f9d6e] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-end pb-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#1b3a2e]">
                  <input
                    type="checkbox"
                    checked={approvalRequired}
                    onChange={(e) => setApprovalRequired(e.target.checked)}
                    className="h-4 w-4 rounded border-emerald-700/30 accent-[#0f9d6e]"
                  />
                  Require manual approval before publish
                </label>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowCreds((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] hover:underline"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {showCreds
                  ? "Hide channel credentials"
                  : "Add optional channel tokens (Telegram / X / Instagram)"}
              </button>

              {showCreds && (
                <div className="mt-3 grid gap-2.5 rounded-xl border border-emerald-900/10 bg-[#f4faf7] p-3.5 sm:grid-cols-2">
                  <input
                    type="password"
                    placeholder="Telegram Bot Token"
                    value={tgToken}
                    onChange={(e) => setTgToken(e.target.value)}
                    className="rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Telegram Chat ID (@channel)"
                    value={tgChat}
                    onChange={(e) => setTgChat(e.target.value)}
                    className="rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="password"
                    placeholder="X Bearer Token"
                    value={xToken}
                    onChange={(e) => setXToken(e.target.value)}
                    className="rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="password"
                    placeholder="Instagram Access Token"
                    value={igToken}
                    onChange={(e) => setIgToken(e.target.value)}
                    className="rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Instagram User ID"
                    value={igUserId}
                    onChange={(e) => setIgUserId(e.target.value)}
                    className="rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {deployError && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {deployError}
          </p>
        )}
        {deployNotice && (
          <p className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-[#065f46]">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {deployNotice}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              limitReached
                ? "bg-amber-100 text-amber-900"
                : "bg-emerald-50 text-[#065f46]"
            }`}
          >
            {workflows.length} / {MAX_WORKFLOWS} workflows used
          </span>
          <button
            type="button"
            disabled={deploying || limitReached}
            onClick={handleDeploy}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0f9d6e] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#047857] disabled:opacity-50"
          >
            <Rocket className="h-4 w-4" />
            {limitReached
              ? "Limit Reached (3/3)"
              : deploying
                ? "Deploying Workflow..."
                : "Compile & Deploy Workflow"}
          </button>
        </div>
      </section>

      {/* Deployed Workflows List */}
      <section className="rounded-2xl border border-emerald-900/12 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#0d1f18]">
            Workspace Workflows ({workflows.length})
          </h2>
          <input
            type="text"
            value={testTopic}
            onChange={(e) => setTestTopic(e.target.value)}
            placeholder="Test topic for Sandbox / Live run..."
            className="w-full max-w-xs rounded-xl border border-emerald-900/15 bg-[#fafdfb] px-3 py-1.5 text-xs text-[#0d1f18] focus:border-[#0f9d6e] focus:bg-white focus:outline-none"
          />
        </div>

        {runError && (
          <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {runError}
          </p>
        )}

        {runResults.length > 0 && (
          <div className="mt-3 grid gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 sm:grid-cols-2">
            {runResults.map((r, i) => (
              <div
                key={`${r.platform}-${i}`}
                className="rounded-lg bg-white p-2.5 text-xs shadow-xs"
              >
                <span className="font-semibold uppercase text-[#047857]">
                  {r.platform}
                </span>{" "}
                · <span className="text-[#466156]">{r.status}</span>
                <p className="mt-1 text-[#0d1f18]">{r.message}</p>
              </div>
            ))}
          </div>
        )}

        {workflows.length === 0 ? (
          <p className="mt-4 text-sm text-[#466156]">
            No workflows deployed yet. Configure a plan above and click Compile
            &amp; Deploy Workflow.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {workflows.map((wf) => (
              <div
                key={wf.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-900/10 bg-[#f9fcfb] p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#0d1f18]">
                      {wf.plan_id}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-medium text-[#065f46]">
                      {wf.mode}
                    </span>
                    {wf.platforms.map((p) => (
                      <span
                        key={p}
                        className="rounded-full border border-emerald-900/15 bg-white px-2 py-0.5 text-[11px] text-[#2b473b]"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                  {wf.user_execution_webhook && (
                    <div className="mt-1.5 flex items-center gap-2 text-xs text-[#466156]">
                      <code className="truncate rounded bg-white px-2 py-0.5 text-[11px] border border-emerald-900/10">
                        {wf.user_execution_webhook}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          copyWebhook(wf.id, wf.user_execution_webhook!)
                        }
                        className="inline-flex items-center gap-1 text-[#047857] hover:underline"
                      >
                        <Copy className="h-3 w-3" />
                        {copiedId === wf.id ? "Copied" : "Copy"}
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={runningId === wf.id}
                    onClick={() => handleRun(wf, "sandbox")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#1b3a2e] transition hover:bg-emerald-50 disabled:opacity-50"
                  >
                    <Play className="h-3 w-3" /> Sandbox
                  </button>
                  <button
                    type="button"
                    disabled={runningId === wf.id}
                    onClick={() => handleRun(wf, "live")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d1f18] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#047857] disabled:opacity-50"
                  >
                    <Play className="h-3 w-3" /> Run Live
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === wf.id}
                    onClick={() => handleDelete(wf.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
