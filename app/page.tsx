import Link from "next/link";
import { ArrowRight, Database, Layers, ShieldCheck, Sliders } from "lucide-react";
import { FlowShowcase } from "./_components/flow-showcase";

const FEATURES = [
  {
    icon: Sliders,
    title: "Consistent Brand Voice",
    desc: "Set your tone, audience, and forbidden words once so every LinkedIn and X draft sounds like your team.",
  },
  {
    icon: Layers,
    title: "Flower Workflow Studio",
    desc: "Compile isolated multi-channel n8n workflows for LinkedIn, X, Instagram, and Telegram right inside your dashboard.",
  },
  {
    icon: Database,
    title: "Self-Hosted PostgreSQL",
    desc: "Your users, workspaces, drafts, and workflows live in your own Docker PostgreSQL instance with local auth.",
  },
  {
    icon: ShieldCheck,
    title: "Scheduled Publishing Queue",
    desc: "Edit drafts, pick connected accounts, and schedule releases on a clean timeline without manual copy-paste.",
  },
];

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f4faf7] text-[#0d1f18]">
      <div className="bg-mint-dots pointer-events-none absolute inset-0" />
      <div className="animate-float-slow pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#34d399]/20 blur-3xl" />
      <div className="pointer-events-none absolute -left-24 top-80 h-80 w-80 rounded-full bg-[#10b981]/15 blur-3xl" />

      {/* Navbar */}
      <header className="relative z-10 border-b border-emerald-900/10 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f9d6e] text-sm font-bold text-white shadow-sm">
              CF
            </span>
            <span className="text-base font-bold tracking-tight text-[#0d1f18]">
              ContentFlow
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-xl px-4 py-2 text-sm font-semibold text-[#1b3a2e] transition hover:bg-emerald-50"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f9d6e] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#047857]"
            >
              Open workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 pb-24 pt-16 sm:px-6 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-700/20 bg-[#d6f5e6] px-4 py-1 text-xs font-semibold text-[#065f46]">
            ContentFlow × FlowerEngine · Editorial Publishing Suite
          </div>

          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-[#0d1f18] sm:text-6xl">
            Write once. Ship across every channel on schedule.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#466156] sm:text-lg">
            Draft raw notes, apply your team&apos;s Brand Voice, compile
            dedicated multi-channel workflows, and publish automatically — all
            running on your own server.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f9d6e] px-6 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-900/10 transition hover:bg-[#047857]"
            >
              Create free workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-emerald-900/15 bg-white px-6 py-3 text-sm font-semibold text-[#0d1f18] transition hover:border-emerald-700/30 hover:bg-emerald-50"
            >
              Sign in
            </Link>
          </div>
        </div>

        {/* Interactive Flow */}
        <section className="mt-14">
          <FlowShowcase />
        </section>

        {/* Feature Cards */}
        <section className="mt-20 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="group rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-xs transition duration-300 hover:-translate-y-1 hover:border-[#0f9d6e]/50 hover:shadow-md"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d6f5e6] text-[#047857] transition group-hover:bg-[#0f9d6e] group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-sm font-bold text-[#0d1f18]">
                  {feat.title}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#466156]">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
