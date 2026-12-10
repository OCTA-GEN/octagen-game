import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const adminSupabase = createClient(supabaseUrl, serviceKey);

export class LapTimer {
  private lapStartMs = new Map<string, number>();

  startLap(playerKey: string, nowMs = Date.now()): void {
    this.lapStartMs.set(playerKey, nowMs);
  }

  async finishLapAndRecord(
    playerKey: string,
    playerName: string,
    nowMs = Date.now()
  ): Promise<{ lapTimeMs: number | null }> {
    const start = this.lapStartMs.get(playerKey);
    this.lapStartMs.set(playerKey, nowMs);
    if (start === undefined) return { lapTimeMs: null };

    const lapTimeMs = Math.max(100, nowMs - start);
    if (supabaseUrl && serviceKey) {
      await adminSupabase.from("lap_scores").insert({
        player_name: playerName,
        lap_time_ms: lapTimeMs,
      });
    }
    return { lapTimeMs };
  }
}
