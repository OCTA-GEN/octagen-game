import * as THREE from "three";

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
}
