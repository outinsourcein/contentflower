"use client";

import { useEffect, useState } from "react";
import {
  Lightbulb,
  Sliders,
  Layers,
  Send,
  CheckCircle2,
  Play,
  Briefcase,
  MessageSquare,
  ArrowRight,
  Clock,
} from "lucide-react";

const PRESETS = [
  {
    label: "Product Launch",
    idea: "We moved our publishing stack to self-hosted PostgreSQL and dedicated n8n workflows — login latency dropped by 70%.",
    linkedin:
      "We moved our publishing stack to self-hosted PostgreSQL and dedicated workflows.\n\nWhat changed in 48 hours:\n• Login latency dropped 70%\n• Every workspace owns its own channel webhooks\n• Zero third-party auth lock-in\n\nSimple, owned infrastructure scales the cleanest.\n\nDo you self-host your core stack or rely on managed tools?",
    x: "Moved our publishing stack to self-hosted PostgreSQL + dedicated channel workflows. Login latency dropped 70% with full data ownership.",
  },
  {
    label: "Founder Note",
    idea: "Talk to 10 real customers before adding another feature. Ship a sharp release every Friday.",
    linkedin:
      "Most roadmaps grow faster than actual customer usage.\n\nOur rule every week:\n• Talk to 10 real users before scoping a new screen\n• Ship one clear improvement every Friday\n• Keep the publishing pipeline boring and reliable\n\nWhat is one thing you cut that made your product better?",
    x: "Most roadmaps grow faster than usage. Talk to 10 real users, cut the noise, and ship one clear improvement every Friday.",
  },
  {
    label: "Multi-Channel Flow",
    idea: "Turn one team update into tailored LinkedIn, X, and Telegram posts scheduled automatically.",
    linkedin:
      "One team update shouldn't take two hours to rewrite for every platform.\n\nOur workflow:\n1. Drop the raw note once in the Editor\n2. Brand Voice rules format it for each channel\n3. Flower Studio routes it to LinkedIn, X, and Telegram on schedule\n\nConsistency becomes a repeatable system instead of manual copy-pasting.",
    x: "Drop one team update -> apply Brand Voice rules -> publish tailored versions to LinkedIn, X, and Telegram on schedule.",
  },
];

const STEPS = [
  { id: 0, title: "Raw Note", subtitle: "Drop an idea", icon: Lightbulb },
  { id: 1, title: "Brand Voice", subtitle: "Tone & rules", icon: Sliders },
  { id: 2, title: "Channel Format", subtitle: "LinkedIn + X", icon: Layers },
  { id: 3, title: "Workflow Ship", subtitle: "Queue & send", icon: Send },
];

export function FlowShowcase() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [platformTab, setPlatformTab] = useState<"linkedin" | "x">("linkedin");

  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % STEPS.length);
    }, 2400);
    return () => clearInterval(timer);
  }, [autoPlay]);

  const current = PRESETS[presetIdx];
  const outputText =
    platformTab === "linkedin" ? current.linkedin : current.x;

  return (
    <div className="relative mx-auto w-full max-w-5xl rounded-3xl border border-emerald-900/12 bg-white p-5 shadow-xl shadow-emerald-950/5 sm:p-8">
      {/* Top control bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-900/10 pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#466156]">
            Walkthrough:
          </span>
          {PRESETS.map((preset, idx) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setPresetIdx(idx);
                setActiveStep(0);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                presetIdx === idx
                  ? "bg-[#0f9d6e] text-white shadow-sm"
                  : "bg-emerald-50 text-[#1d4536] hover:bg-emerald-100"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setAutoPlay((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-900/15 bg-[#f4faf7] px-3 py-1.5 text-xs font-medium text-[#1b3a2e] transition hover:bg-emerald-100"
        >
          <Play
            className={`h-3 w-3 ${autoPlay ? "text-[#0f9d6e]" : "text-zinc-400"}`}
          />
          {autoPlay ? "Auto-play ON" : "Paused"}
        </button>
      </div>

      {/* 4-Stage Pipeline */}
      <div className="relative mt-6 grid gap-3 sm:grid-cols-4">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          const isCurrent = activeStep === index;
          const isCompleted = activeStep > index;
          return (
            <button
              key={step.title}
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setActiveStep(index);
              }}
              className={`group relative flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all duration-300 ${
                isCurrent
                  ? "scale-[1.02] border-[#0f9d6e] bg-[#ebf9f2] shadow-md shadow-emerald-900/5"
                  : isCompleted
                    ? "border-emerald-700/20 bg-emerald-50/50"
                    : "border-emerald-900/10 bg-[#fafdfb] hover:border-emerald-700/30"
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-300 ${
                  isCurrent
                    ? "bg-[#0f9d6e] text-white"
                    : isCompleted
                      ? "bg-[#d6f5e6] text-[#047857]"
                      : "bg-emerald-950/5 text-[#466156]"
                }`}
              >
                {isCompleted ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <Icon className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#0d1f18]">
                  {step.title}
                </div>
                <div className="text-xs text-[#466156]">{step.subtitle}</div>
              </div>

              {index < STEPS.length - 1 && (
                <ArrowRight
                  className={`hidden sm:block absolute -right-2.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 transition-colors ${
                    isCurrent || isCompleted
                      ? "text-[#0f9d6e]"
                      : "text-emerald-900/25"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Progress Bar */}
      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-emerald-100">
        <div
          className="animate-flow-beam h-full rounded-full bg-gradient-to-r from-[#047857] via-[#10b981] to-[#34d399] transition-all duration-500"
          style={{ width: `${((activeStep + 1) / STEPS.length) * 100}%` }}
        />
      </div>

      {/* Live Preview Split */}
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {/* Input */}
        <div className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-[#f6fbf9] p-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#047857]">
                <Lightbulb className="h-3.5 w-3.5" /> Source Note
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#3b594d] border border-emerald-900/10">
                Workspace Draft
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#0d1f18]">
              “{current.idea}”
            </p>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-emerald-900/10 pt-4">
            <span className="rounded-full bg-[#d6f5e6] px-2.5 py-1 text-[11px] font-medium text-[#065f46]">
              Direct &amp; editorial tone
            </span>
            <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#2b473b] border border-emerald-900/10">
              Forbidden words filtered
            </span>
            <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#2b473b] border border-emerald-900/10">
              n8n + PostgreSQL
            </span>
          </div>
        </div>

        {/* Output */}
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5 rounded-xl bg-[#f4faf7] p-1">
              <button
                type="button"
                onClick={() => setPlatformTab("linkedin")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  platformTab === "linkedin"
                    ? "bg-[#0f9d6e] text-white"
                    : "text-[#466156] hover:text-[#0d1f18]"
                }`}
              >
                <Briefcase className="h-3.5 w-3.5" /> LinkedIn
              </button>
              <button
                type="button"
                onClick={() => setPlatformTab("x")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  platformTab === "x"
                    ? "bg-[#0d1f18] text-white"
                    : "text-[#466156] hover:text-[#0d1f18]"
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" /> X (Twitter)
              </button>
            </div>

            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#047857]">
              <Clock className="h-3 w-3" />
              {activeStep === 3 ? "Scheduled · 09:00 AM" : "Formatted"}
            </span>
          </div>

          <pre
            key={`${presetIdx}-${platformTab}`}
            className="animate-fade-up mt-4 whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#0d1f18]"
          >
            {outputText}
          </pre>

          <div className="mt-4 flex items-center justify-between border-t border-emerald-900/10 pt-3 text-xs text-[#466156]">
            <span>
              {outputText.length}
              {platformTab === "x" ? " / 280 chars" : " chars"}
            </span>
            <span className="font-semibold text-[#047857]">
              Ready for queue
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
