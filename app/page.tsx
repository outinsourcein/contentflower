import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 text-center">
      <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
        ContentFlow
      </h1>
      <p className="mt-2 max-w-md text-sm text-zinc-600">
        Turn raw ideas into on-brand LinkedIn and X posts, and schedule them
        automatically.
      </p>
      <div className="mt-6 flex gap-3">
        <Link
          href="/login"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Sign in
        </Link>
        <Link
          href="/signup"
          className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
        >
          Create account
        </Link>
      </div>
    </main>
  );
}
