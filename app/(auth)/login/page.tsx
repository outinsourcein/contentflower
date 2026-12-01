"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, Mail, CheckCircle2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = (await res.json()) as { error?: string };

      if (!res.ok) {
        setError(
          data.error ?? "Unable to sign in. Please check your credentials.",
        );
        setLoading(false);
        return;
      }

      router.push("/dashboard/editor");
      router.refresh();
    } catch {
      setError("Network error while contacting the server. Please try again.");
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f4faf7] px-4 py-10 text-[#0d1f18]">
      <div className="bg-mint-dots pointer-events-none absolute inset-0" />

      <div className="relative z-10 grid w-full max-w-4xl overflow-hidden rounded-3xl border border-emerald-900/12 bg-white shadow-xl shadow-emerald-950/5 md:grid-cols-2">
        {/* Left mint editorial panel */}
        <div className="hidden flex-col justify-between bg-[#0d2b20] p-8 text-white md:flex">
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10b981] text-sm font-bold text-[#062016]">
                CF
              </span>
              <span className="text-base font-bold tracking-tight">
                ContentFlow
              </span>
            </Link>

            <h2 className="mt-10 text-2xl font-bold leading-snug">
              Your editorial workspace &amp; workflow studio in one place.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-emerald-100/80">
              Sign in to draft LinkedIn &amp; X posts, manage your Brand Voice,
              and deploy multi-channel n8n automations.
            </p>
          </div>

          <div className="space-y-3 rounded-2xl border border-emerald-400/20 bg-emerald-950/60 p-4">
            {[
              "Content Editor + Brand Voice",
              "FlowerEngine Workflow Studio",
              "Self-hosted PostgreSQL + Local Ollama",
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2.5 text-xs text-emerald-100"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34d399]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right form */}
        <div className="p-7 sm:p-10">
          <span className="inline-block rounded-full bg-[#d6f5e6] px-3 py-1 text-xs font-semibold text-[#065f46]">
            Workspace Sign In
          </span>

          <h1 className="mt-4 text-2xl font-bold text-[#0d1f18]">Sign in</h1>
          <p className="mt-1 text-sm text-[#466156]">
            Enter your email and password to continue.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold uppercase tracking-wider text-[#466156]"
              >
                Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b877b]" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full rounded-xl border border-emerald-900/15 bg-[#fafdfb] py-2.5 pl-10 pr-3 text-sm text-[#0d1f18] placeholder-[#7d978c] transition focus:border-[#0f9d6e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f9d6e]/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-[#466156]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b877b]" />
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full rounded-xl border border-emerald-900/15 bg-[#fafdfb] py-2.5 pl-10 pr-3 text-sm text-[#0d1f18] placeholder-[#7d978c] transition focus:border-[#0f9d6e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f9d6e]/20"
                />
              </div>
            </div>

            {error && (
              <p className="animate-fade-up rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f9d6e] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#047857] disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign in"}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#466156]">
            No account yet?{" "}
            <Link
              href="/signup"
              className="font-semibold text-[#047857] underline-offset-4 hover:underline"
            >
              Create one
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
