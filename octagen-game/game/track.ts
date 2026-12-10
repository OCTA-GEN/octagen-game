export type Checkpoint = {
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
}
