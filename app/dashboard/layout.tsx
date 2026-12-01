import Link from "next/link";
import { redirect } from "next/navigation";
import { getActiveWorkspace } from "@/lib/workspace";

const navItems = [
  { href: "/dashboard/editor", label: "Editor" },
  { href: "/dashboard/studio", label: "Workflow Studio" },
  { href: "/dashboard/brand", label: "Brand Voice" },
  { href: "/dashboard/publishing", label: "Publishing" },
];

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getActiveWorkspace();

  if (!ctx) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-[#f4faf7] text-[#0d1f18]">
      <header className="sticky top-0 z-20 border-b border-emerald-900/10 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-7">
            <Link
              href="/dashboard/editor"
              className="flex items-center gap-2.5 font-semibold tracking-tight text-[#0d1f18]"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f9d6e] text-xs font-bold text-white shadow-sm">
                CF
              </span>
              <span className="text-base">ContentFlow</span>
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-3 py-1.5 font-medium text-[#3b594d] transition hover:bg-emerald-50 hover:text-[#047857]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-sm">
            {ctx.workspace && (
              <span className="hidden rounded-full border border-emerald-700/15 bg-emerald-50 px-3 py-1 text-xs font-medium text-[#065f46] sm:inline-block">
                {ctx.workspace.name} · {ctx.workspace.plan_status}
              </span>
            )}
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="rounded-lg border border-emerald-900/15 bg-white px-3 py-1.5 text-xs font-medium text-[#1b3a2e] transition hover:border-emerald-700/30 hover:bg-emerald-50"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {!ctx.workspace ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            No workspace found for your account yet. Make sure the PostgreSQL
            schema (<code>db/init.sql</code>) has been applied.
          </div>
        ) : (
          <>
            {!ctx.hasActiveSubscription && (
              <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                Your workspace plan is currently{" "}
                <strong>{ctx.workspace.plan_status}</strong>. Activate a
                subscription to generate and schedule posts.
              </div>
            )}
            {children}
          </>
        )}
      </main>
    </div>
  );
}
