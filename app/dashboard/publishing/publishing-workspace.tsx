"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  KeyRound,
  Link2,
  MessageSquare,
  Trash2,
  AlertCircle,
} from "lucide-react";

export interface ConnectedAccountRow {
  id: string;
  platform: "linkedin" | "x";
  platform_user_id: string;
  account_name: string | null;
  token_expires_at: string | null;
  created_at: string;
}

export interface QueueVariantRow {
  id: string;
  platform: "linkedin" | "x";
  content: string;
  status: "draft" | "scheduled" | "processing" | "published" | "failed";
  scheduled_at: string | null;
  published_at: string | null;
  error_message: string | null;
  account_name: string | null;
}

interface Props {
  initialAccounts: ConnectedAccountRow[];
  initialQueue: QueueVariantRow[];
  linkedinOAuthReady: boolean;
  xOAuthReady: boolean;
  appUrl: string;
  connectedBanner: string | null;
  oauthErrorBanner: string | null;
}

export function PublishingWorkspace({
  initialAccounts,
  initialQueue,
  linkedinOAuthReady,
  xOAuthReady,
  appUrl,
  connectedBanner,
  oauthErrorBanner,
}: Props) {
  const [accounts, setAccounts] = useState<ConnectedAccountRow[]>(initialAccounts);
  const [openGuide, setOpenGuide] = useState<"linkedin" | "x" | null>("linkedin");

  // Direct token form state
  const [platform, setPlatform] = useState<"linkedin" | "x">("linkedin");
  const [accountName, setAccountName] = useState("");
  const [platformUserId, setPlatformUserId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleManualConnect(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/social-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform,
          account_name: accountName.trim(),
          platform_user_id: platformUserId.trim() || undefined,
          access_token: accessToken.trim(),
        }),
      });
      const data = (await res.json()) as {
        account?: ConnectedAccountRow;
        error?: string;
      };

      if (!res.ok || !data.account) {
        setFeedback({
          type: "error",
          text: data.error ?? "Could not save social account.",
        });
      } else {
        setAccounts((prev) => [
          data.account!,
          ...prev.filter((a) => a.id !== data.account!.id),
        ]);
        setAccountName("");
        setPlatformUserId("");
        setAccessToken("");
        setFeedback({
          type: "success",
          text: `${platform === "linkedin" ? "LinkedIn" : "X"} account connected! You can now select it in the Editor.`,
        });
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while saving account.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(
        `/api/social-accounts?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        setAccounts((prev) => prev.filter((a) => a.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d6f5e6] px-3 py-1 text-xs font-semibold text-[#065f46]">
            <Link2 className="h-3.5 w-3.5" /> Social Accounts &amp; Publishing Queue
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0d1f18]">
            Publishing &amp; Connections
          </h1>
          <p className="mt-1 text-sm text-[#466156]">
            Connect your LinkedIn and X accounts via OAuth 2.0 or direct Access
            Token, then schedule posts from the{" "}
            <Link
              href="/dashboard/editor"
              className="font-semibold text-[#047857] underline"
            >
              Editor
            </Link>
            .
          </p>
        </div>
      </div>

      {/* OAuth callback banners */}
      {connectedBanner && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-[#065f46]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Connected {connectedBanner === "linkedin" ? "LinkedIn" : "X"} account
          successfully!
        </div>
      )}
      {oauthErrorBanner && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{oauthErrorBanner}</span>
        </div>
      )}

      {/* Platform Connect Cards + Step-by-Step Instructions */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* LinkedIn Card */}
        <section className="rounded-2xl border border-emerald-900/12 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d6f5e6] text-[#047857]">
                <Briefcase className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0d1f18]">LinkedIn</h2>
                <p className="text-xs text-[#466156]">
                  Publish personal profile updates with <code>w_member_social</code>
                </p>
              </div>
            </div>
            <a
              href="/api/oauth/linkedin"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f9d6e] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#047857]"
            >
              <Link2 className="h-3.5 w-3.5" />
              {linkedinOAuthReady ? "Connect LinkedIn" : "OAuth Connect"}
            </a>
          </div>

          <button
            type="button"
            onClick={() =>
              setOpenGuide(openGuide === "linkedin" ? null : "linkedin")
            }
            className="mt-4 flex w-full items-center justify-between rounded-xl border border-emerald-900/10 bg-[#f4faf7] px-3.5 py-2.5 text-left text-xs font-semibold text-[#065f46]"
          >
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" />
              How to get your LinkedIn Access Token &amp; Member ID
            </span>
            {openGuide === "linkedin" ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {openGuide === "linkedin" && (
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-[#2b473b]">
              <li>
                Open the{" "}
                <a
                  href="https://www.linkedin.com/developers/apps"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 font-semibold text-[#047857] underline"
                >
                  LinkedIn Developer Portal <ExternalLink className="h-3 w-3" />
                </a>{" "}
                and click <strong>Create app</strong>.
              </li>
              <li>
                Under the <strong>Products</strong> tab, request access to{" "}
                <strong>Share on LinkedIn</strong> and{" "}
                <strong>Sign In with LinkedIn using OpenID Connect</strong>.
              </li>
              <li>
                For 1-click OAuth, add this Redirect URL under{" "}
                <strong>Auth → OAuth 2.0 settings</strong>:
                <code className="mt-1 block break-all rounded-lg bg-[#f4faf7] px-2.5 py-1 text-[11px] text-[#0d1f18]">
                  {appUrl}/api/oauth/linkedin/callback
                </code>
              </li>
              <li>
                <strong>Fastest way (Direct Token):</strong> Open{" "}
                <a
                  href="https://www.linkedin.com/developers/tools/oauth"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 font-semibold text-[#047857] underline"
                >
                  OAuth 2.0 Token Generator <ExternalLink className="h-3 w-3" />
                </a>
                , select your app, check <code>openid</code>, <code>profile</code>,
                and <code>w_member_social</code>, click{" "}
                <strong>Request access token</strong>, and paste it in the form
                below.
              </li>
            </ol>
          )}
        </section>

        {/* X (Twitter) Card */}
        <section className="rounded-2xl border border-emerald-900/12 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0d1f18] text-white">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0d1f18]">
                  X (Twitter)
                </h2>
                <p className="text-xs text-[#466156]">
                  Post tweets with <code>tweet.write</code> +{" "}
                  <code>users.read</code>
                </p>
              </div>
            </div>
            <a
              href="/api/oauth/x"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d1f18] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#047857]"
            >
              <Link2 className="h-3.5 w-3.5" />
              {xOAuthReady ? "Connect X" : "OAuth Connect"}
            </a>
          </div>

          <button
            type="button"
            onClick={() => setOpenGuide(openGuide === "x" ? null : "x")}
            className="mt-4 flex w-full items-center justify-between rounded-xl border border-emerald-900/10 bg-[#f4faf7] px-3.5 py-2.5 text-left text-xs font-semibold text-[#065f46]"
          >
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" />
              How to get your X (Twitter) Access Token &amp; Handle
            </span>
            {openGuide === "x" ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {openGuide === "x" && (
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-[#2b473b]">
              <li>
                Open the{" "}
                <a
                  href="https://developer.x.com/en/portal/dashboard"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 font-semibold text-[#047857] underline"
                >
                  X Developer Portal <ExternalLink className="h-3 w-3" />
                </a>{" "}
                and open your Project &amp; App.
              </li>
              <li>
                Go to <strong>User authentication settings → Set up</strong>,
                choose <strong>Read and write</strong>, and select{" "}
                <strong>Web App</strong>.
              </li>
              <li>
                Set the Callback URI to:
                <code className="mt-1 block break-all rounded-lg bg-[#f4faf7] px-2.5 py-1 text-[11px] text-[#0d1f18]">
                  {appUrl}/api/oauth/x/callback
                </code>
              </li>
              <li>
                Copy your <strong>Client ID / Secret</strong> into{" "}
                <code>.env</code> for 1-click OAuth, <strong>or</strong> go to{" "}
                <strong>Keys and tokens</strong>, generate an Access Token,
                and paste your <code>@handle</code> + token in the form below.
              </li>
            </ol>
          )}
        </section>
      </div>

      {/* Direct Token Connect Form */}
      <section className="rounded-2xl border border-emerald-900/12 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#0f9d6e]" />
          <h2 className="text-base font-bold text-[#0d1f18]">
            Direct Token Connect (Instant Setup)
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#466156]">
          Paste an Access Token from LinkedIn or X to connect immediately and
          start scheduling posts. Tokens are stored server-side in PostgreSQL
          and never sent back to the browser.
        </p>

        <form
          onSubmit={handleManualConnect}
          className="mt-4 grid gap-3 sm:grid-cols-4"
        >
          <div>
            <label className="block text-xs font-semibold text-[#466156]">
              Platform
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as "linkedin" | "x")}
              className="mt-1 block w-full rounded-xl border border-emerald-900/15 bg-[#fafdfb] px-3 py-2 text-sm text-[#0d1f18] focus:border-[#0f9d6e] focus:bg-white focus:outline-none"
            >
              <option value="linkedin">LinkedIn</option>
              <option value="x">X (Twitter)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#466156]">
              Account Name / @Handle
            </label>
            <input
              type="text"
              required
              placeholder={platform === "x" ? "@yourhandle" : "Your Name"}
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              className="mt-1 block w-full rounded-xl border border-emerald-900/15 bg-[#fafdfb] px-3 py-2 text-sm text-[#0d1f18] focus:border-[#0f9d6e] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#466156]">
              Platform User ID (optional)
            </label>
            <input
              type="text"
              placeholder="Auto-filled if blank"
              value={platformUserId}
              onChange={(e) => setPlatformUserId(e.target.value)}
              className="mt-1 block w-full rounded-xl border border-emerald-900/15 bg-[#fafdfb] px-3 py-2 text-sm text-[#0d1f18] focus:border-[#0f9d6e] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#466156]">
              Access Token
            </label>
            <input
              type="password"
              required
              placeholder="Paste access token..."
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              className="mt-1 block w-full rounded-xl border border-emerald-900/15 bg-[#fafdfb] px-3 py-2 text-sm text-[#0d1f18] focus:border-[#0f9d6e] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex-1">
              {feedback && (
                <p
                  className={`rounded-xl px-3 py-2 text-xs font-medium ${
                    feedback.type === "success"
                      ? "bg-emerald-50 text-[#065f46]"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#0f9d6e] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#047857] disabled:opacity-50"
            >
              {saving ? "Connecting..." : "Save Connected Account"}
            </button>
          </div>
        </form>
      </section>

      {/* Connected Accounts List */}
      <section className="rounded-2xl border border-emerald-900/12 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-[#0d1f18]">
          Connected Accounts ({accounts.length})
        </h2>
        {accounts.length === 0 ? (
          <p className="mt-2 text-sm text-[#466156]">
            No LinkedIn or X accounts connected yet. Use OAuth Connect or Direct
            Token Connect above.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center justify-between rounded-xl border border-emerald-900/10 bg-[#f6fbf9] p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#d6f5e6] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#065f46]">
                      {acc.platform}
                    </span>
                    <span className="text-sm font-semibold text-[#0d1f18]">
                      {acc.account_name || acc.platform_user_id}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#466156]">
                    ID: {acc.platform_user_id} · Connected{" "}
                    {new Date(acc.created_at).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={deletingId === acc.id}
                  onClick={() => handleDisconnect(acc.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Disconnect
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Publishing Queue */}
      <section className="rounded-2xl border border-emerald-900/12 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0d1f18]">
            Publishing Queue ({initialQueue.length})
          </h2>
          <Link
            href="/dashboard/editor"
            className="text-xs font-semibold text-[#047857] hover:underline"
          >
            + Create new post
          </Link>
        </div>

        {initialQueue.length === 0 ? (
          <p className="mt-2 text-sm text-[#466156]">
            No drafts or scheduled posts yet. Generate your first LinkedIn and X
            variants in the Editor.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {initialQueue.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-emerald-900/10 bg-[#f9fcfb] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#0d1f18] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-white">
                      {item.platform}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.status === "published"
                          ? "bg-emerald-100 text-[#065f46]"
                          : item.status === "scheduled"
                            ? "bg-teal-100 text-teal-900"
                            : item.status === "failed"
                              ? "bg-red-100 text-red-800"
                              : "bg-zinc-200 text-zinc-800"
                      }`}
                    >
                      {item.status}
                    </span>
                    {item.account_name && (
                      <span className="text-xs text-[#466156]">
                        via {item.account_name}
                      </span>
                    )}
                  </div>
                  {item.scheduled_at && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#466156]">
                      <Clock className="h-3 w-3" />
                      {new Date(item.scheduled_at).toLocaleString()}
                    </span>
                  )}
                </div>
                <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-[#0d1f18]">
                  {item.content}
                </p>
                {item.error_message && (
                  <p className="mt-2 rounded-lg bg-red-50 px-3 py-1.5 text-xs text-red-700">
                    {item.error_message}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
