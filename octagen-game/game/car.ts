import type { PlayerInputState } from "@/shared/types";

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
}
