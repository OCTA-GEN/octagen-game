"use client";

import { useEffect, useRef } from "react";
import { GameEngine } from "@/game/engine";
import type { InputStore } from "@/game/input";
import type { PlayerSlot } from "@/shared/types";

type Props = { players: PlayerSlot[]; inputs: InputStore };

export function GameCanvas({ players, inputs }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const engine = new GameEngine(el, inputs);
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [inputs]);

  useEffect(() => {
    engineRef.current?.syncPlayers(players);
  }, [players]);

  return <div ref={containerRef} className="h-full w-full" />;
}