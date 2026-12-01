"use client";

import { useState, type FormEvent } from "react";
import type { Database } from "@/lib/types/database";

type BrandConfig = Database["public"]["Tables"]["brand_configs"]["Row"];

interface Props {
  workspaceId: string;
  initialConfig: BrandConfig | null;
}

export function BrandConfigForm({ workspaceId, initialConfig }: Props) {
  const [configId, setConfigId] = useState<string | null>(
    initialConfig?.id ?? null,
  );
  const [brandName, setBrandName] = useState(initialConfig?.brand_name ?? "");
  const [toneOfVoice, setToneOfVoice] = useState(
    initialConfig?.tone_of_voice ?? "",
  );
  const [targetAudience, setTargetAudience] = useState(
    initialConfig?.target_audience ?? "",
  );
  const [forbiddenWords, setForbiddenWords] = useState(
    (initialConfig?.forbidden_words ?? []).join(", "),
  );
  const [linkedinGuidelines, setLinkedinGuidelines] = useState(
    initialConfig?.linkedin_guidelines ?? "",
  );
  const [xGuidelines, setXGuidelines] = useState(
    initialConfig?.x_guidelines ?? "",
  );

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    const parsedForbidden = forbiddenWords
      .split(",")
      .map((w) => w.trim())
      .filter(Boolean);

    const payload = {
      brand_name: brandName.trim(),
      tone_of_voice: toneOfVoice.trim(),
      target_audience: targetAudience.trim(),
      forbidden_words: parsedForbidden,
      linkedin_guidelines: linkedinGuidelines.trim(),
      x_guidelines: xGuidelines.trim(),
    };

    try {
      const res = await fetch("/api/brand", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        config?: { id: string };
        error?: string;
      };

      if (!res.ok) {
        setMessage({ type: "error", text: data.error ?? "Failed to save brand voice." });
      } else {
        if (data.config?.id && !configId) {
          setConfigId(data.config.id);
        }
        setMessage({ type: "success", text: "Brand voice saved." });
      }
    } catch {
      setMessage({ type: "error", text: "Network error while saving brand voice." });
    }

    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-5">
      <div>
        <label
          htmlFor="brand_name"
          className="block text-sm font-medium text-zinc-700"
        >
          Brand Name
        </label>
        <input
          id="brand_name"
          type="text"
          placeholder="e.g. Acme Studio"
          value={brandName}
          onChange={(e) => setBrandName(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="tone_of_voice"
          className="block text-sm font-medium text-zinc-700"
        >
          Tone of Voice
        </label>
        <textarea
          id="tone_of_voice"
          rows={3}
          placeholder="e.g. Witty, educational, direct, uses short paragraphs and clear takeaways"
          value={toneOfVoice}
          onChange={(e) => setToneOfVoice(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="target_audience"
          className="block text-sm font-medium text-zinc-700"
        >
          Target Audience (ICP)
        </label>
        <input
          id="target_audience"
          type="text"
          placeholder="e.g. B2B SaaS founders, agency owners, and solo creators"
          value={targetAudience}
          onChange={(e) => setTargetAudience(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="forbidden_words"
          className="block text-sm font-medium text-zinc-700"
        >
          Forbidden Words (comma-separated)
        </label>
        <input
          id="forbidden_words"
          type="text"
          placeholder="e.g. delve, game-changer, unlock, synergy"
          value={forbiddenWords}
          onChange={(e) => setForbiddenWords(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
        />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label
            htmlFor="linkedin_guidelines"
            className="block text-sm font-medium text-zinc-700"
          >
            LinkedIn Guidelines
          </label>
          <textarea
            id="linkedin_guidelines"
            rows={4}
            placeholder="e.g. Start with a 1-line hook, use bullet points, end with a question and 3 relevant hashtags."
            value={linkedinGuidelines}
            onChange={(e) => setLinkedinGuidelines(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="x_guidelines"
            className="block text-sm font-medium text-zinc-700"
          >
            X (Twitter) Guidelines
          </label>
          <textarea
            id="x_guidelines"
            rows={4}
            placeholder="e.g. Punchy single tweet under 280 chars, no hashtags, conversational."
            value={xGuidelines}
            onChange={(e) => setXGuidelines(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
          />
        </div>
      </div>

      {message && (
        <p
          className={`rounded-lg px-3 py-2 text-sm ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
      >
        {saving ? "Saving..." : "Save Brand Voice"}
      </button>
    </form>
  );
}
