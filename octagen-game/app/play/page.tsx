"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ControllerPad } from "@/components/ControllerPad";
import { getSocket } from "@/lib/socket";
import type { PlayerInputState } from "@/shared/types";

function ControllerInner() {
  const searchParams = useSearchParams();
  const code = (searchParams.get("code") ?? "").toUpperCase();
  const [name, setName] = useState("");
  const [joined, setJoined] = useState(false);
  const [token, setToken] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!code) return;
    const saved = localStorage.getItem(`racing_token_${code}`);
    if (saved) setToken(saved);
  }, [code]);

  // Re-join automatically if the socket reconnects.
  useEffect(() => {
    if (!joined) return;
    const socket = getSocket();
    const rejoin = () =>
      socket.emit("room:join", { code, name, reconnectToken: token }, () => {});
    socket.on("connect", rejoin);
    return () => {
      socket.off("connect", rejoin);
    };
  }, [joined, code, name, token]);

  const joinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !name.trim()) return;
    getSocket().emit(
      "room:join",
      { code, name: name.trim(), reconnectToken: token || undefined },
      (res) => {
        if (res.ok && res.player) {
          localStorage.setItem(`racing_token_${code}`, res.player.reconnectToken);
          setToken(res.player.reconnectToken);
          setJoined(true);
        } else {
          setError(res.error ?? "Could not join");
        }
      }
    );
  };

  const handleInputChange = (input: PlayerInputState) => {
    if (!code || !token) return;
    getSocket().emit("player:input", { code, token, input });
  };

  if (!joined) {
    return (
      <form
        onSubmit={joinRoom}
        className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 bg-slate-950 p-6 text-white"
      >
        <h1 className="text-2xl font-bold">Join Room {code}</h1>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your nickname"
          className="rounded border border-slate-700 bg-slate-900 px-3 py-2"
          required
        />
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <button type="submit" className="rounded bg-emerald-500 px-4 py-2 font-semibold text-slate-950">
          Join
        </button>
      </form>
    );
  }

  return <ControllerPad onInputChange={handleInputChange} />;
}

export default function PlayPage() {
  return (
    <Suspense fallback={<div className="p-6 text-white">Loading controller...</div>}>
      <ControllerInner />
    </Suspense>
  );
}