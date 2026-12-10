#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="${1:-racing-game}"

create_file_if_missing() {
  local target="$1"
  local content="$2"

  if [ -e "$target" ]; then
    echo "Exists, skipping: $target"
    return 0
  fi

  mkdir -p "$(dirname "$target")"
  printf '%s\n' "$content" > "$target"
  echo "Created: $target"
}

mkdir -p \
  "$ROOT_DIR/app/api/scores" \
  "$ROOT_DIR/app/game" \
  "$ROOT_DIR/app/leaderboard" \
  "$ROOT_DIR/app/play" \
  "$ROOT_DIR/components" \
  "$ROOT_DIR/game" \
  "$ROOT_DIR/lib" \
  "$ROOT_DIR/server" \
  "$ROOT_DIR/shared"

create_file_if_missing "$ROOT_DIR/.env.local" '# Supabase (public read + server write)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Socket.IO server URL
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
SOCKET_PORT=3001'

create_file_if_missing "$ROOT_DIR/shared/types.ts" 'export type PlayerInputState = {
  steer: number; // -1 (left) to 1 (right)
  gas: boolean;
  brake: boolean;
};

export type PlayerSlot = {
  id: string;
  name: string;
  slotIndex: number;
  reconnectToken: string;
  connected: boolean;
};

export type RoomState = {
  code: string;
  status: "lobby" | "countdown" | "racing" | "finished";
  players: PlayerSlot[];
};

export interface ServerToClientEvents {
  "room:state": (state: RoomState) => void;
  "race:tick": (payload: { tick: number; timestamp: number }) => void;
  "player:input": (payload: { playerId: string; input: PlayerInputState }) => void;
}

export interface ClientToServerEvents {
  "room:create": (cb: (state: RoomState) => void) => void;
  "room:join": (
    payload: { code: string; name: string; reconnectToken?: string },
    cb: (res: { ok: boolean; player?: PlayerSlot; state?: RoomState; error?: string }) => void
  ) => void;
  "race:start": (payload: { code: string }) => void;
  "player:input": (payload: { code: string; token: string; input: PlayerInputState }) => void;
}'

create_file_if_missing "$ROOT_DIR/lib/socket.ts" '"use client";

import { io, Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "@/shared/types";

let socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;

export function getSocket(): Socket<ServerToClientEvents, ClientToServerEvents> {
  if (!socket) {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:3001";
    socket = io(url, {
      autoConnect: true,
      transports: ["websocket", "polling"],
    });
  }
  return socket;
}'

create_file_if_missing "$ROOT_DIR/lib/supabase.ts" 'import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);'

create_file_if_missing "$ROOT_DIR/game/input.ts" 'import type { PlayerInputState } from "@/shared/types";

export class InputStore {
  private inputs = new Map<string, PlayerInputState>();

  setPlayerInput(playerId: string, state: PlayerInputState): void {
    this.inputs.set(playerId, {
      steer: Math.max(-1, Math.min(1, state.steer)),
      gas: Boolean(state.gas),
      brake: Boolean(state.brake),
    });
  }

  getPlayerInput(playerId: string): PlayerInputState {
    return (
      this.inputs.get(playerId) ?? {
        steer: 0,
        gas: false,
        brake: false,
      }
    );
  }
}'

create_file_if_missing "$ROOT_DIR/game/car.ts" 'import type { PlayerInputState } from "@/shared/types";

export type CarState = {
  id: string;
  x: number;
  z: number;
  heading: number;
  speed: number;
  lap: number;
  checkpointIndex: number;
};

export function stepCar(car: CarState, input: PlayerInputState, dt: number): CarState {
  const accel = 28;
  const brakeForce = 36;
  const maxSpeed = 42;
  const drag = 2.4;
  const turnRate = 2.6;

  let speed = car.speed;
  if (input.gas) speed += accel * dt;
  if (input.brake) speed -= brakeForce * dt;
  speed -= speed * drag * dt;
  speed = Math.max(-12, Math.min(maxSpeed, speed));

  const steerFactor = Math.min(1, Math.abs(speed) / 6) * (speed >= -0.1 ? 1 : -1);
  const heading = car.heading - input.steer * turnRate * steerFactor * dt;

  const x = car.x + Math.sin(heading) * speed * dt;
  const z = car.z + Math.cos(heading) * speed * dt;

  return { ...car, x, z, heading, speed };
}'

create_file_if_missing "$ROOT_DIR/game/track.ts" 'export type Checkpoint = {
  x: number;
  z: number;
  radius: number;
};

export const TRACK_CHECKPOINTS: Checkpoint[] = [
  { x: 0, z: -40, radius: 12 },
  { x: 40, z: -40, radius: 12 },
  { x: 40, z: 40, radius: 12 },
  { x: 0, z: 40, radius: 12 },
];

export function evaluateCheckpointProgress(
  x: number,
  z: number,
  currentLap: number,
  checkpointIndex: number
): { lap: number; checkpointIndex: number } {
  const target = TRACK_CHECKPOINTS[checkpointIndex];
  if (!target) return { lap: currentLap, checkpointIndex: 0 };

  const dist = Math.hypot(x - target.x, z - target.z);
  if (dist <= target.radius) {
    const nextIdx = (checkpointIndex + 1) % TRACK_CHECKPOINTS.length;
    const nextLap = nextIdx === 0 ? currentLap + 1 : currentLap;
    return { lap: nextLap, checkpointIndex: nextIdx };
  }

  return { lap: currentLap, checkpointIndex };
}'

create_file_if_missing "$ROOT_DIR/game/cameras.ts" 'import * as THREE from "three";

export function updateChaseCamera(
  camera: THREE.PerspectiveCamera,
  targetPos: THREE.Vector3,
  heading: number,
  dt: number
): void {
  const distance = 9;
  const height = 4.5;
  const desiredPos = new THREE.Vector3(
    targetPos.x - Math.sin(heading) * distance,
    targetPos.y + height,
    targetPos.z - Math.cos(heading) * distance
  );
  camera.position.lerp(desiredPos, Math.min(1, dt * 8));
  camera.lookAt(targetPos.x, targetPos.y + 1, targetPos.z);
}

export function applySplitViewport(
  renderer: THREE.WebGLRenderer,
  slotIndex: number,
  totalPlayers: number,
  width: number,
  height: number
): void {
  const cols = totalPlayers > 1 ? 2 : 1;
  const rows = totalPlayers > 2 ? 2 : 1;
  const vpW = Math.floor(width / cols);
  const vpH = Math.floor(height / rows);
  const col = slotIndex % cols;
  const row = Math.floor(slotIndex / cols);
  const bottomRow = rows - 1 - row;

  renderer.setViewport(col * vpW, bottomRow * vpH, vpW, vpH);
  renderer.setScissor(col * vpW, bottomRow * vpH, vpW, vpH);
  renderer.setScissorTest(true);
}'

create_file_if_missing "$ROOT_DIR/game/engine.ts" 'import * as THREE from "three";

export class GameEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private rafId: number | null = null;
  private lastTime = 0;

  constructor(private container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x111827);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    this.camera.position.set(0, 12, 20);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.8);
    const dir = new THREE.DirectionalLight(0xffffff, 1.2);
    dir.position.set(20, 40, 20);
    this.scene.add(ambient, dir);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshStandardMaterial({ color: 0x1f2937 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);

    window.addEventListener("resize", this.handleResize);
  }

  private handleResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  start(): void {
    this.lastTime = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private update(_dt: number): void {
    // Integrate car physics, checkpoints, and camera updates here
  }

  dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.handleResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}'

create_file_if_missing "$ROOT_DIR/components/GameCanvas.tsx" '"use client";

import { useEffect, useRef } from "react";
import { GameEngine } from "@/game/engine";

export function GameCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const engine = new GameEngine(el);
    engine.start();

    return () => {
      engine.dispose();
    };
  }, []);

  return <div ref={containerRef} className="h-full w-full" />;
}'

create_file_if_missing "$ROOT_DIR/components/Lobby.tsx" '"use client";

import type { RoomState } from "@/shared/types";

type LobbyProps = {
  room: RoomState | null;
  joinUrl: string;
  onStartRace: () => void;
};

export function Lobby({ room, joinUrl, onStartRace }: LobbyProps) {
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-slate-800 bg-slate-900 p-6 text-white">
      <h2 className="text-2xl font-bold">Room: {room?.code ?? "----"}</h2>
      <p className="mt-1 text-sm text-slate-400">Scan or open on your phone: {joinUrl}</p>

      {/* Render QR code library (e.g. qrcode.react) with joinUrl */}
      <div className="my-4 rounded bg-slate-800 p-3 text-xs text-slate-300">
        QR Target: {joinUrl}
      </div>

      <h3 className="mt-4 text-sm font-semibold uppercase tracking-wide text-slate-400">
        Players ({room?.players.length ?? 0})
      </h3>
      <ul className="mt-2 space-y-2">
        {(room?.players ?? []).map((p) => (
          <li key={p.id} className="flex items-center justify-between rounded bg-slate-800/80 px-3 py-2">
            <span>{p.name}</span>
            <span className="text-xs text-emerald-400">{p.connected ? "Connected" : "Reconnecting"}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onStartRace}
        className="mt-6 w-full rounded-lg bg-emerald-500 px-4 py-3 font-semibold text-slate-950 hover:bg-emerald-400"
      >
        Start Race
      </button>
    </div>
  );
}'

create_file_if_missing "$ROOT_DIR/components/ControllerPad.tsx" '"use client";

import { useState } from "react";
import type { PlayerInputState } from "@/shared/types";

type ControllerPadProps = {
  onInputChange: (next: PlayerInputState) => void;
};

export function ControllerPad({ onInputChange }: ControllerPadProps) {
  const [steer, setSteer] = useState(0);
  const [gas, setGas] = useState(false);
  const [brake, setBrake] = useState(false);
  const [tiltEnabled, setTiltEnabled] = useState(false);

  const emit = (nextSteer: number, nextGas: boolean, nextBrake: boolean) => {
    setSteer(nextSteer);
    setGas(nextGas);
    setBrake(nextBrake);
    onInputChange({ steer: nextSteer, gas: nextGas, brake: nextBrake });
  };

  const requestTiltPermission = async () => {
    const devOrientation = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    if (typeof devOrientation.requestPermission === "function") {
      const res = await devOrientation.requestPermission();
      setTiltEnabled(res === "granted");
    } else {
      setTiltEnabled(true);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-950 p-4 text-white">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={requestTiltPermission}
          className="rounded bg-slate-800 px-3 py-2 text-sm"
        >
          {tiltEnabled ? "Tilt Active" : "Enable Tilt"}
        </button>
        <button
          type="button"
          onClick={() => emit(0, gas, brake)}
          className="rounded bg-slate-800 px-3 py-2 text-sm"
        >
          Calibrate Center
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <button
          type="button"
          onPointerDown={() => emit(steer, gas, true)}
          onPointerUp={() => emit(steer, gas, false)}
          className="h-32 rounded-xl bg-rose-600 text-xl font-bold"
        >
          BRAKE
        </button>
        <button
          type="button"
          onPointerDown={() => emit(steer, true, brake)}
          onPointerUp={() => emit(steer, false, brake)}
          className="h-32 rounded-xl bg-emerald-500 text-xl font-bold text-slate-950"
        >
          GAS
        </button>
      </div>
    </div>
  );
}'

create_file_if_missing "$ROOT_DIR/app/page.tsx" 'import Link from "next/link";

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
}'

create_file_if_missing "$ROOT_DIR/app/game/page.tsx" '"use client";

import { useEffect, useState } from "react";
import { GameCanvas } from "@/components/GameCanvas";
import { Lobby } from "@/components/Lobby";
import { getSocket } from "@/lib/socket";
import type { RoomState } from "@/shared/types";

export default function GamePage() {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [joinUrl, setJoinUrl] = useState("");

  useEffect(() => {
    const socket = getSocket();
    socket.emit("room:create", (state) => {
      setRoom(state);
      const origin = window.location.origin;
      setJoinUrl(`${origin}/play?code=${state.code}`);
    });

    socket.on("room:state", (nextState) => {
      setRoom(nextState);
    });

    return () => {
      socket.off("room:state");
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
      <GameCanvas />
    </main>
  );
}'

create_file_if_missing "$ROOT_DIR/app/play/page.tsx" '"use client";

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

  useEffect(() => {
    if (!code) return;
    const saved = sessionStorage.getItem(`racing_token_${code}`);
    if (saved) setToken(saved);
  }, [code]);

  const joinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !name.trim()) return;
    getSocket().emit(
      "room:join",
      { code, name: name.trim(), reconnectToken: token || undefined },
      (res) => {
        if (res.ok && res.player) {
          sessionStorage.setItem(`racing_token_${code}`, res.player.reconnectToken);
          setToken(res.player.reconnectToken);
          setJoined(true);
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
}'

create_file_if_missing "$ROOT_DIR/app/leaderboard/page.tsx" 'import Link from "next/link";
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
}'

create_file_if_missing "$ROOT_DIR/app/api/scores/route.ts" 'import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET() {
  const { data, error } = await supabase
    .from("lap_scores")
    .select("id, player_name, lap_time_ms, created_at")
    .order("lap_time_ms", { ascending: true })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ scores: data ?? [] });
}'

create_file_if_missing "$ROOT_DIR/server/rooms.ts" 'import crypto from "node:crypto";
import type { PlayerSlot, RoomState } from "../shared/types";

export class RoomManager {
  private rooms = new Map<string, RoomState>();
  private maxPlayers: number;

  constructor(maxPlayers = 4) {
    this.maxPlayers = maxPlayers;
  }

  createRoom(): RoomState {
    const code = crypto.randomBytes(3).toString("hex").toUpperCase();
    const state: RoomState = { code, status: "lobby", players: [] };
    this.rooms.set(code, state);
    return state;
  }

  getRoom(code: string): RoomState | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  joinRoom(
    code: string,
    name: string,
    reconnectToken?: string
  ): { ok: boolean; player?: PlayerSlot; state?: RoomState; error?: string } {
    const room = this.getRoom(code);
    if (!room) return { ok: false, error: "Room not found" };

    if (reconnectToken) {
      const existing = room.players.find((p) => p.reconnectToken === reconnectToken);
      if (existing) {
        existing.connected = true;
        return { ok: true, player: existing, state: room };
      }
    }

    if (room.players.length >= this.maxPlayers) {
      return { ok: false, error: "Room is full" };
    }

    const player: PlayerSlot = {
      id: crypto.randomUUID(),
      name,
      slotIndex: room.players.length,
      reconnectToken: crypto.randomBytes(16).toString("hex"),
      connected: true,
    };
    room.players.push(player);
    return { ok: true, player, state: room };
  }
}'

create_file_if_missing "$ROOT_DIR/server/scores.ts" 'import { createClient } from "@supabase/supabase-js";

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
}'

create_file_if_missing "$ROOT_DIR/server/index.ts" 'import { Server } from "socket.io";
import type { ClientToServerEvents, ServerToClientEvents } from "../shared/types";
import { RoomManager } from "./rooms";

const port = Number(process.env.SOCKET_PORT || 3001);
const rooms = new RoomManager(4);

const io = new Server<ClientToServerEvents, ServerToClientEvents>(port, {
  cors: { origin: "*" },
});

io.on("connection", (socket) => {
  socket.on("room:create", (cb) => {
    const state = rooms.createRoom();
    socket.join(state.code);
    cb(state);
  });

  socket.on("room:join", ({ code, name, reconnectToken }, cb) => {
    const result = rooms.joinRoom(code, name, reconnectToken);
    if (result.ok && result.state) {
      socket.join(result.state.code);
      io.to(result.state.code).emit("room:state", result.state);
    }
    cb(result);
  });

  socket.on("race:start", ({ code }) => {
    const room = rooms.getRoom(code);
    if (!room) return;
    room.status = "racing";
    io.to(room.code).emit("room:state", room);
  });

  socket.on("player:input", ({ code, token, input }) => {
    const room = rooms.getRoom(code);
    const player = room?.players.find((p) => p.reconnectToken === token);
    if (!room || !player) return;
    socket.to(room.code).emit("player:input", { playerId: player.id, input });
  });
});

console.log(`Socket.IO server listening on :${port}`);'

echo "Done. Structure ready in $ROOT_DIR"