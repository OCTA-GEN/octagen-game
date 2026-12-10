import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-950 p-6 text-white">
      <h1 className="text-4xl font-bold">Racing Game</h1>
      <div className="flex gap-4">
        <Link
          href="/game"
          className="rounded-lg bg-emerald-500 px-6 py-3 font-semibold text-slate-950 hover:bg-emerald-400"
        >
          Start Game
        </Link>
        <Link
          href="/leaderboard"
          className="rounded-lg border border-slate-700 px-6 py-3 font-semibold hover:bg-slate-900"
        >
          Leaderboard
        </Link>
      </div>
    </main>
  );
}
