"use client";

import { useEffect, useRef, useState } from "react";
import type { PlayerInputState } from "@/shared/types";

const MAX_TILT_DEG = 40;
const DEADZONE_DEG = 3;
const SEND_MS = 33;

type Props = { onInputChange: (next: PlayerInputState) => void };

export function ControllerPad({ onInputChange }: Props) {
  const [tiltEnabled, setTiltEnabled] = useState(false);
  const [error, setError] = useState("");
  const [steerView, setSteerView] = useState(0);
  const [gasOn, setGasOn] = useState(false);
  const [brakeOn, setBrakeOn] = useState(false);

  const wheelDeg = useRef(0);
  const offsetDeg = useRef(0);
  const flip = useRef(1);
  const pedals = useRef({ gas: false, brake: false });
  const sendRef = useRef(onInputChange);
  const lastSent = useRef("");

  useEffect(() => {
    sendRef.current = onInputChange;
  }, [onInputChange]);

  // Read tilt as a steering-wheel angle in the screen plane.
  useEffect(() => {
    if (!tiltEnabled) return;
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      const b = (e.beta * Math.PI) / 180;
      const g = (e.gamma * Math.PI) / 180;
      // World "up" expressed in device coordinates
      const ux = -Math.cos(b) * Math.sin(g);
      const uy = Math.sin(b);
      const raw = screen.orientation?.angle ?? 0;
      const ang = ((raw % 360) + 360) % 360;
      let sx: number, sy: number;
      if (ang === 90) { sx = -uy; sy = ux; }
      else if (ang === 270) { sx = uy; sy = -ux; }
      else if (ang === 180) { sx = -ux; sy = -uy; }
      else { sx = ux; sy = uy; }
      wheelDeg.current = (Math.atan2(-sx, sy) * 180) / Math.PI;
    };
    window.addEventListener("deviceorientation", onOrientation);
    return () => window.removeEventListener("deviceorientation", onOrientation);
  }, [tiltEnabled]);

  // Send at ~30Hz, only when something changed.
  useEffect(() => {
    const id = setInterval(() => {
      let delta = (wheelDeg.current - offsetDeg.current) * flip.current;
      if (Math.abs(delta) < DEADZONE_DEG) delta = 0;
      const steer = Math.max(-1, Math.min(1, delta / MAX_TILT_DEG));
      const next: PlayerInputState = {
        steer: Math.round(steer * 100) / 100,
        gas: pedals.current.gas,
        brake: pedals.current.brake,
      };
      setSteerView(next.steer);
      const key = JSON.stringify(next);
      if (key !== lastSent.current) {
        lastSent.current = key;
        sendRef.current(next);
      }
    }, SEND_MS);
    return () => clearInterval(id);
  }, []);

  const enableTilt = async () => {
    try {
      const DOE = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<"granted" | "denied">;
      };
      if (typeof DOE.requestPermission === "function") {
        const res = await DOE.requestPermission();
        if (res !== "granted") {
          setError("Tilt permission was denied.");
          return;
        }
      }
      setTiltEnabled(true);
      setError("");
    } catch {
      setError("Could not enable tilt. The page must be on HTTPS.");
    }
  };

  const hold = (key: "gas" | "brake", set: (v: boolean) => void) => {
    const release = () => {
      pedals.current[key] = false;
      set(false);
    };
    return {
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pedals.current[key] = true;
        set(true);
      },
      onPointerUp: release,
      onPointerCancel: release,
      onLostPointerCapture: release,
    };
  };

  return (
    <div className="fixed inset-0 flex touch-none select-none gap-3 bg-slate-950 p-3 text-white">
      <button
        type="button"
        {...hold("brake", setBrakeOn)}
        className={`flex-1 rounded-2xl text-2xl font-bold ${brakeOn ? "bg-rose-400" : "bg-rose-600"}`}
      >
        BRAKE
      </button>

      <div className="flex w-44 flex-col items-center justify-between gap-2">
        <button type="button" onClick={enableTilt} className="w-full rounded bg-slate-800 px-2 py-2 text-sm">
          {tiltEnabled ? "Tilt Active" : "Enable Tilt"}
        </button>
        <button
          type="button"
          onClick={() => (offsetDeg.current = wheelDeg.current)}
          className="w-full rounded bg-slate-800 px-2 py-2 text-sm"
        >
          Calibrate Center
        </button>
        <button
          type="button"
          onClick={() => (flip.current = -flip.current)}
          className="w-full rounded bg-slate-800 px-2 py-2 text-sm"
        >
          Flip Steering
        </button>
        <div className="relative h-3 w-full rounded bg-slate-800">
          <div
            className="absolute top-0 h-3 w-3 rounded-full bg-emerald-400"
            style={{ left: `calc(${((steerView + 1) / 2) * 100}% - 6px)` }}
          />
        </div>
        {error && <p className="text-xs text-rose-400">{error}</p>}
      </div>

      <button
        type="button"
        {...hold("gas", setGasOn)}
        className={`flex-1 rounded-2xl text-2xl font-bold text-slate-950 ${gasOn ? "bg-emerald-300" : "bg-emerald-500"}`}
      >
        GAS
      </button>
    </div>
  );
}