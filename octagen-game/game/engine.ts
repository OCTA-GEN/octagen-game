import * as THREE from "three";
import type { PlayerSlot } from "@/shared/types";
import type { InputStore } from "./input";
import { stepCar, type CarState } from "./car";
import { updateChaseCamera } from "./cameras";

const CAR_COLORS = [0x3b82f6, 0xef4444, 0x22c55e, 0xeab308];

type CarEntry = { state: CarState; mesh: THREE.Mesh };

export class GameEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private rafId: number | null = null;
  private lastTime = 0;
  private cars = new Map<string, CarEntry>();

  constructor(private container: HTMLElement, private inputs: InputStore) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x111827);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    this.camera.position.set(0, 12, -20);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    this.scene.add(
      new THREE.AmbientLight(0xffffff, 0.8),
      Object.assign(new THREE.DirectionalLight(0xffffff, 1.2), {
        position: new THREE.Vector3(20, 40, 20),
      })
    );

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshStandardMaterial({ color: 0x1f2937 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);
    this.scene.add(new THREE.GridHelper(400, 80, 0x374151, 0x374151));

    window.addEventListener("resize", this.handleResize);
  }

  private handleResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  syncPlayers(players: PlayerSlot[]): void {
    for (const p of players) {
      if (this.cars.has(p.id)) continue;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(2, 1, 4),
        new THREE.MeshStandardMaterial({ color: CAR_COLORS[p.slotIndex % CAR_COLORS.length] })
      );
      const startX = p.slotIndex * 6 - 3;
      mesh.position.set(startX, 0.5, 0);
      this.scene.add(mesh);
      this.cars.set(p.id, {
        mesh,
        state: { id: p.id, x: startX, z: 0, heading: 0, speed: 0, lap: 0, checkpointIndex: 0 },
      });
    }
  }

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

  private update(dt: number): void {
    let first: CarEntry | undefined;
    for (const [id, entry] of this.cars) {
      entry.state = stepCar(entry.state, this.inputs.getPlayerInput(id), dt);
      entry.mesh.position.set(entry.state.x, 0.5, entry.state.z);
      entry.mesh.rotation.y = entry.state.heading;
      first ??= entry;
    }
    if (first) updateChaseCamera(this.camera, first.mesh.position, first.state.heading, dt);
  }

  dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.handleResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}