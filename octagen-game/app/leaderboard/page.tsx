import Link from "next/link";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const { data, error } = await supabase
    .from("lap_scores")
    .select("id, player_name, lap_time_ms, created_at")
    .order("lap_time_ms", { ascending: true })
    .limit(20);

  return (
    <main className="mx-auto min-h-screen max-w-2xl bg-slate-950 p-6 text-white">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Leaderboard</h1>
        <Link href="/" className="text-sm text-emerald-400 hover:underline">
          Home
        </Link>
      </div>

      {error && <p className="mt-4 text-sm text-rose-400">Failed to load scores: {error.message}</p>}

      <table className="mt-6 w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-800 text-slate-400">
            <th className="py-2">#</th>
            <th className="py-2">Player</th>
            <th className="py-2">Best Lap</th>
          </tr>
        </thead>
        <tbody>
          {(data ?? []).map((row, idx) => (
            <tr key={row.id} className="border-b border-slate-900">
              <td className="py-2">{idx + 1}</td>
              <td className="py-2">{row.player_name}</td>
              <td className="py-2">{(row.lap_time_ms / 1000).toFixed(2)}s</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
