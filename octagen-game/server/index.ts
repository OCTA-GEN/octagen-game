import { Server } from "socket.io";
import type { ClientToServerEvents, RoomState, ServerToClientEvents } from "../shared/types";
import { RoomManager } from "./rooms";

const port = Number(process.env.SOCKET_PORT || 3001);
const rooms = new RoomManager(4);
const socketPlayers = new Map<string, { code: string; playerId: string }>();

const io = new Server<ClientToServerEvents, ServerToClientEvents>(port, {
  cors: { origin: "*" },
});

// Never send reconnect tokens to anyone but the player they belong to.
const publicState = (room: RoomState): RoomState => ({
  ...room,
  players: room.players.map((p) => ({ ...p, reconnectToken: "" })),
});

io.on("connection", (socket) => {
  socket.on("room:create", (cb) => {
    const state = rooms.createRoom();
    socket.join(state.code);
    cb(publicState(state));
  });

  socket.on("room:join", ({ code, name, reconnectToken }, cb) => {
    const result = rooms.joinRoom(code, name, reconnectToken);
    if (result.ok && result.state && result.player) {
      socket.join(result.state.code);
      socketPlayers.set(socket.id, { code: result.state.code, playerId: result.player.id });
      io.to(result.state.code).emit("room:state", publicState(result.state));
      cb({ ok: true, player: result.player, state: publicState(result.state) });
      return;
    }
    cb(result);
  });

  socket.on("race:start", ({ code }) => {
    const room = rooms.getRoom(code);
    if (!room) return;
    room.status = "racing";
    io.to(room.code).emit("room:state", publicState(room));
  });

  socket.on("player:input", ({ code, token, input }) => {
    const room = rooms.getRoom(code);
    const player = room?.players.find((p) => p.reconnectToken === token);
    if (!room || !player) return;
    const clean = {
      steer: Math.max(-1, Math.min(1, Number(input?.steer) || 0)),
      gas: Boolean(input?.gas),
      brake: Boolean(input?.brake),
    };
    socket.to(room.code).emit("player:input", { playerId: player.id, input: clean });
  });

  socket.on("disconnect", () => {
    const info = socketPlayers.get(socket.id);
    if (!info) return;
    socketPlayers.delete(socket.id);
    const room = rooms.getRoom(info.code);
    const player = room?.players.find((p) => p.id === info.playerId);
    if (room && player) {
      player.connected = false;
      io.to(room.code).emit("room:state", publicState(room));
    }
  });
});

console.log(`Socket.IO server listening on :${port}`);