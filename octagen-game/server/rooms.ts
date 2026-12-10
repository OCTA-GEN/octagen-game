import crypto from "node:crypto";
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
}
