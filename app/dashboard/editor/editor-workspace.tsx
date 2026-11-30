"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/types/database";

type PostRow = Database["public"]["Tables"]["posts"]["Row"];
type VariantRow = Database["public"]["Tables"]["post_variants"]["Row"];
export type SafeSocialAccount = Pick<
  Database["public"]["Tables"]["social_accounts"]["Row"],
  "id" | "platform" | "account_name" | "platform_user_id"
>;

interface Props {
  workspaceId: string;
  hasActiveSubscription: boolean;
  initialPosts: PostRow[];
  initialVariants: VariantRow[];
  socialAccounts: SafeSocialAccount[];
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function EditorWorkspace({
  workspaceId,
  hasActiveSubscription,
  initialPosts,
  initialVariants,
  socialAccounts,
}: Props) {
  const [posts, setPosts] = useState<PostRow[]>(initialPosts);
  const [variants, setVariants] = useState<VariantRow[]>(initialVariants);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(
    initialPosts[0]?.id ?? null,
  );

  const [idea, setIdea] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Local edits per variant id
  const [draftContent, setDraftContent] = useState<Record<string, string>>({});
  const [draftAccount, setDraftAccount] = useState<Record<string, string>>({});
  const [draftSchedule, setDraftSchedule] = useState<Record<string, string>>({});
  const [savingVariantId, setSavingVariantId] = useState<string | null>(null);
  const [variantFeedback, setVariantFeedback] = useState<
    Record<string, { type: "success" | "error"; text: string }>
  >({});

  // Subscribe via Supabase Realtime to posts & post_variants for this workspace
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`editor-workspace-${workspaceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "posts",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const incoming = payload.new as PostRow;
            setPosts((prev) =>
              prev.some((p) => p.id === incoming.id)
                ? prev
                : [incoming, ...prev],
            );
          } else if (payload.eventType === "UPDATE") {
            const incoming = payload.new as PostRow;
            setPosts((prev) =>
              prev.map((p) => (p.id === incoming.id ? incoming : p)),
            );
          } else if (payload.eventType === "DELETE") {
            const removed = payload.old as { id: string };
            setPosts((prev) => prev.filter((p) => p.id !== removed.id));
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "post_variants",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const incoming = payload.new as VariantRow;
            setVariants((prev) =>
              prev.some((v) => v.id === incoming.id)
                ? prev
                : [...prev, incoming],
            );
          } else if (payload.eventType === "UPDATE") {
            const incoming = payload.new as VariantRow;
            setVariants((prev) =>
              prev.map((v) => (v.id === incoming.id ? incoming : v)),
            );
          } else if (payload.eventType === "DELETE") {
            const removed = payload.old as { id: string };
            setVariants((prev) => prev.filter((v) => v.id !== removed.id));
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [workspaceId]);

  const activePost = useMemo(
    () => posts.find((p) => p.id === selectedPostId) ?? null,
    [posts, selectedPostId],
  );

  const activeVariants = useMemo(
    () =>
      variants
        .filter((v) => v.post_id === selectedPostId)
        .sort((a, b) => a.platform.localeCompare(b.platform)),
    [variants, selectedPostId],
  );

  async function handleGenerate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!idea.trim()) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/posts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: idea.trim() }),
      });

      const data = (await res.json()) as { post_id?: string; error?: string };

      if (!res.ok || !data.post_id) {
        setSubmitError(data.error ?? "Failed to start post generation");
        setSubmitting(false);
        return;
      }

      const optimisticPost: PostRow = {
        id: data.post_id,
        workspace_id: workspaceId,
        client_id: null,
        source_idea: idea.trim(),
        status: "generating",
        error_message: null,
        created_at: new Date().toISOString(),
      };

      setPosts((prev) =>
        prev.some((p) => p.id === optimisticPost.id)
          ? prev
          : [optimisticPost, ...prev],
      );
      setSelectedPostId(data.post_id);
      setIdea("");
    } catch {
      setSubmitError("Network error while contacting /api/posts/generate");
    } finally {
      setSubmitting(false);
    }
  }

  async function updateVariant(
    variant: VariantRow,
    mode: "draft" | "schedule" | "publish_now",
  ) {
    const content = (draftContent[variant.id] ?? variant.content).trim();
    const accountId =
      draftAccount[variant.id] !== undefined
        ? draftAccount[variant.id]
        : (variant.social_account_id ?? "");
    const scheduleLocal =
      draftSchedule[variant.id] !== undefined
        ? draftSchedule[variant.id]
        : toDatetimeLocalValue(variant.scheduled_at);

    if (variant.platform === "x" && content.length > 280) {
      setVariantFeedback((prev) => ({
        ...prev,
        [variant.id]: {
          type: "error",
          text: "X posts must be 280 characters or fewer.",
        },
      }));
      return;
    }

    if ((mode === "schedule" || mode === "publish_now") && !accountId) {
      setVariantFeedback((prev) => ({
        ...prev,
        [variant.id]: {
          type: "error",
          text: "Select a connected account before scheduling.",
        },
      }));
      return;
    }

    let scheduledAt: string | null = variant.scheduled_at;
    let status: VariantRow["status"] = variant.status;

    if (mode === "draft") {
      status = "draft";
      scheduledAt = scheduleLocal ? new Date(scheduleLocal).toISOString() : null;
    } else if (mode === "publish_now") {
      status = "scheduled";
      scheduledAt = new Date().toISOString();
    } else if (mode === "schedule") {
      if (!scheduleLocal) {
        setVariantFeedback((prev) => ({
          ...prev,
          [variant.id]: {
            type: "error",
            text: "Choose a date and time to schedule.",
          },
        }));
        return;
      }
      status = "scheduled";
      scheduledAt = new Date(scheduleLocal).toISOString();
    }

    setSavingVariantId(variant.id);
    setVariantFeedback((prev) => {
      const next = { ...prev };
      delete next[variant.id];
      return next;
    });

    const supabase = createClient();
    const { data, error } = await supabase
      .from("post_variants")
      .update({
        content,
        social_account_id: accountId || null,
        scheduled_at: scheduledAt,
        status,
      })
      .eq("id", variant.id)
      .select("*")
      .single();

    if (error || !data) {
      setVariantFeedback((prev) => ({
        ...prev,
        [variant.id]: {
          type: "error",
          text: error?.message ?? "Failed to update variant",
        },
      }));
    } else {
      setVariants((prev) => prev.map((v) => (v.id === data.id ? data : v)));
      setVariantFeedback((prev) => ({
        ...prev,
        [variant.id]: {
          type: "success",
          text:
            mode === "draft"
              ? "Draft saved."
              : mode === "publish_now"
                ? "Queued for immediate publishing."
                : "Post scheduled.",
        },
      }));
    }

    setSavingVariantId(null);
  }

  return (
    <div className="space-y-6">
      {/* Idea Submission Card */}
      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-zinc-900">
              Content Editor
            </h1>
            <p className="mt-1 text-sm text-zinc-600">
              Enter a raw idea or draft. n8n will generate LinkedIn and X
              variants using your Brand Voice.
            </p>
          </div>
          <Link
            href="/dashboard/brand"
            className="text-xs font-medium text-zinc-600 underline hover:text-zinc-900"
          >
            Edit Brand Voice
          </Link>
        </div>

        <form onSubmit={handleGenerate} className="mt-4 space-y-3">
          <textarea
            rows={4}
            required
            placeholder="What do you want to post about today? Share a rough thought, bullet points, or a lesson learned..."
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            disabled={!hasActiveSubscription || submitting}
            className="block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none disabled:bg-zinc-100"
          />

          {submitError && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={!hasActiveSubscription || submitting || !idea.trim()}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {submitting ? "Generating..." : "Generate LinkedIn & X Variants"}
          </button>
        </form>
      </section>

      {/* Main Split: Recent Ideas + Variant Editor */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Posts List */}
        <aside className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-zinc-900">Recent Ideas</h2>
          {posts.length === 0 ? (
            <p className="mt-3 text-xs text-zinc-500">
              No ideas yet. Submit one above to generate your first variants.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {posts.map((post) => {
                const isSelected = post.id === selectedPostId;
                return (
                  <li key={post.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedPostId(post.id)}
                      className={`w-full rounded-lg border p-3 text-left text-xs transition ${
                        isSelected
                          ? "border-zinc-900 bg-zinc-50"
                          : "border-zinc-200 hover:bg-zinc-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            post.status === "ready"
                              ? "bg-emerald-100 text-emerald-800"
                              : post.status === "failed"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {post.status}
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          {new Date(post.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-zinc-800">
                        {post.source_idea}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Active Post Variants */}
        <div className="space-y-4 lg:col-span-2">
          {!activePost ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
              Select a post or generate a new one to view and schedule variants.
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                    Source Idea
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      activePost.status === "ready"
                        ? "bg-emerald-100 text-emerald-800"
                        : activePost.status === "failed"
                          ? "bg-red-100 text-red-800"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {activePost.status === "generating"
                      ? "Generating via n8n..."
                      : activePost.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-zinc-800">
                  {activePost.source_idea}
                </p>
                {activePost.error_message && (
                  <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                    {activePost.error_message}
                  </p>
                )}
              </div>

              {activePost.status === "generating" && activeVariants.length === 0 && (
                <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">
                  Waiting for n8n to finish generating variants. They will
                  appear here automatically via Realtime.
                </div>
              )}

              {activeVariants.map((variant) => {
                const value = draftContent[variant.id] ?? variant.content;
                const accountVal =
                  draftAccount[variant.id] !== undefined
                    ? draftAccount[variant.id]
                    : (variant.social_account_id ?? "");
                const scheduleVal =
                  draftSchedule[variant.id] !== undefined
                    ? draftSchedule[variant.id]
                    : toDatetimeLocalValue(variant.scheduled_at);

                const platformAccounts = socialAccounts.filter(
                  (a) => a.platform === variant.platform,
                );
                const isLocked =
                  variant.status === "processing" ||
                  variant.status === "published";
                const isOverXLimit =
                  variant.platform === "x" && value.length > 280;
                const feedback = variantFeedback[variant.id];

                return (
                  <div
                    key={variant.id}
                    className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold capitalize text-zinc-900">
                        {variant.platform === "x" ? "X (Twitter)" : "LinkedIn"}
                      </h3>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs ${
                            isOverXLimit
                              ? "font-semibold text-red-600"
                              : "text-zinc-500"
                          }`}
                        >
                          {value.length}
                          {variant.platform === "x" ? " / 280" : " chars"}
                        </span>
                        <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
                          {variant.status}
                        </span>
                      </div>
                    </div>

                    <textarea
                      rows={variant.platform === "x" ? 4 : 7}
                      value={value}
                      disabled={isLocked}
                      onChange={(e) =>
                        setDraftContent((prev) => ({
                          ...prev,
                          [variant.id]: e.target.value,
                        }))
                      }
                      className="mt-3 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none disabled:bg-zinc-50"
                    />

                    {variant.error_message && (
                      <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                        Publish error: {variant.error_message}
                      </p>
                    )}

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-zinc-700">
                          Account
                        </label>
                        {platformAccounts.length === 0 ? (
                          <p className="mt-1 text-xs text-zinc-500">
                            No {variant.platform} account connected.{" "}
                            <Link
                              href="/dashboard/publishing"
                              className="underline"
                            >
                              Connect one
                            </Link>
                          </p>
                        ) : (
                          <select
                            value={accountVal}
                            disabled={isLocked}
                            onChange={(e) =>
                              setDraftAccount((prev) => ({
                                ...prev,
                                [variant.id]: e.target.value,
                              }))
                            }
                            className="mt-1 block w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-900"
                          >
                            <option value="">Select account...</option>
                            {platformAccounts.map((acc) => (
                              <option key={acc.id} value={acc.id}>
                                {acc.account_name || acc.platform_user_id}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-700">
                          Schedule time
                        </label>
                        <input
                          type="datetime-local"
                          value={scheduleVal}
                          disabled={isLocked}
                          onChange={(e) =>
                            setDraftSchedule((prev) => ({
                              ...prev,
                              [variant.id]: e.target.value,
                            }))
                          }
                          className="mt-1 block w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-900"
                        />
                      </div>
                    </div>

                    {feedback && (
                      <p
                        className={`mt-3 rounded-lg px-3 py-2 text-xs ${
                          feedback.type === "success"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {feedback.text}
                      </p>
                    )}

                    {!isLocked && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={savingVariantId === variant.id}
                          onClick={() => updateVariant(variant, "draft")}
                          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
                        >
                          Save Draft
                        </button>
                        <button
                          type="button"
                          disabled={savingVariantId === variant.id || isOverXLimit}
                          onClick={() => updateVariant(variant, "schedule")}
                          className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                        >
                          Schedule
                        </button>
                        <button
                          type="button"
                          disabled={savingVariantId === variant.id || isOverXLimit}
                          onClick={() => updateVariant(variant, "publish_now")}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          Publish Now
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
