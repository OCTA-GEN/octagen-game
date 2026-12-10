export type PlayerInputState = {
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
}
