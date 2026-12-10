import type { PlayerInputState } from "@/shared/types";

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
}
