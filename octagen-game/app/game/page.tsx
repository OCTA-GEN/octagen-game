"use client";

import { useEffect, useRef, useState } from "react";
import { GameCanvas } from "@/components/GameCanvas";
import { Lobby } from "@/components/Lobby";
import { InputStore } from "@/game/input";
import { getSocket } from "@/lib/socket";
import type { RoomState } from "@/shared/types";

export default function GamePage() {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [joinUrl, setJoinUrl] = useState("");
  const inputs = useRef(new InputStore());
  const created = useRef(false);

  useEffect(() => {
    const socket = getSocket();
    const onState = (s: RoomState) => setRoom(s);
    const onInput = ({ playerId, input }: { playerId: string; input: Parameters<InputStore["setPlayerInput"]>[1] }) =>
      inputs.current.setPlayerInput(playerId, input);

    socket.on("room:state", onState);
    socket.on("player:input", onInput);

    if (!created.current) {
      created.current = true; // Strict Mode runs effects twice in dev
      socket.emit("room:create", (state) => {
        setRoom(state);
        setJoinUrl(`${window.location.origin}/play?code=${state.code}`);
      });
    }

    return () => {
      socket.off("room:state", onState);
      socket.off("player:input", onInput);
    };
  }, []);

  const handleStartRace = () => {
    if (!room) return;
    getSocket().emit("race:start", { code: room.code });
  };

  if (!room || room.status === "lobby") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
        <Lobby room={room} joinUrl={joinUrl} onStartRace={handleStartRace} />
      </main>
    );
  }

  return (
    <main className="h-screen w-screen overflow-hidden bg-slate-950">
      <GameCanvas players={room.players} inputs={inputs.current} />
    </main>
  );
}