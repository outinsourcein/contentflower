import Link from "next/link";
import { redirect } from "next/navigation";
import { getActiveWorkspace } from "@/lib/workspace";

const navItems = [
  { href: "/dashboard/editor", label: "Editor" },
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
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/dashboard/editor" className="text-base font-semibold">
              ContentFlow
            </Link>
            <nav className="flex items-center gap-4 text-sm">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-zinc-600 hover:text-zinc-900"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-sm">
            {ctx.workspace && (
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
                {ctx.workspace.name} · {ctx.workspace.plan_status}
              </span>
            )}
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {!ctx.workspace ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            No workspace found for your account yet. Make sure the Supabase
            migration (<code>0001_init.sql</code>) has been applied.
          </div>
        ) : (
          <>
            {!ctx.hasActiveSubscription && (
              <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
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
