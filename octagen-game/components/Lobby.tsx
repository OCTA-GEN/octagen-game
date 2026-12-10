"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { RoomState } from "@/shared/types";

type LobbyProps = {
  room: RoomState | null;
  joinUrl: string;
  onStartRace: () => void;
};

export function Lobby({ room, joinUrl, onStartRace }: LobbyProps) {
  const [qr, setQr] = useState("");

  useEffect(() => {
    if (!joinUrl) return;
    QRCode.toDataURL(joinUrl, { width: 240, margin: 1 }).then(setQr);
  }, [joinUrl]);

  const playerCount = room?.players.length ?? 0;

  return (
    <div className="mx-auto max-w-xl rounded-xl border border-slate-800 bg-slate-900 p-6 text-white">
      <h2 className="text-2xl font-bold">Room: {room?.code ?? "----"}</h2>
      <p className="mt-1 break-all text-sm text-slate-400">{joinUrl}</p>

      <div className="my-4 flex justify-center">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="Scan to join" className="rounded bg-white p-2" />
        ) : (
          <div className="h-60 w-60 animate-pulse rounded bg-slate-800" />
        )}
      </div>

      <h3 className="mt-4 text-sm font-semibold uppercase tracking-wide text-slate-400">
        Players ({playerCount})
      </h3>
      <ul className="mt-2 space-y-2">
        {(room?.players ?? []).map((p) => (
          <li key={p.id} className="flex items-center justify-between rounded bg-slate-800/80 px-3 py-2">
            <span>{p.name}</span>
            <span className={`text-xs ${p.connected ? "text-emerald-400" : "text-amber-400"}`}>
              {p.connected ? "Connected" : "Reconnecting"}
            </span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onStartRace}
        disabled={playerCount === 0}
        className="mt-6 w-full rounded-lg bg-emerald-500 px-4 py-3 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
      >
        Start Race
      </button>
    </div>
  );
}