import { getSpriteMeta, type SpriteId } from "@/assets/registry";
import type { AlleySceneModel, SceneEntity } from "@/engine/scene-types";
import {
  SIMULATION_CAPS,
  createInitialSimulation,
  projectSimulationEntities,
  stepSimulation,
} from "@/engine/simulation/simulation-engine";
import type { SimulationState } from "@/engine/simulation/types";

/**
 * Computes a compact signature string representing the exact discrete animation
 * frame of every animated entity + nocturnal light shimmer step.
 */
export function computeAnimationSignature(
  scene: AlleySceneModel,
  elapsedMs: number,
  reducedMotion: boolean,
): string {
  if (reducedMotion) {
    return `static:${scene.seed}:${scene.lightingMode}`;
  }

  const parts: string[] = [scene.lightingMode];
  for (const entity of scene.entities) {
    const meta = getSpriteMeta(entity.spriteId as SpriteId);
    if (!meta?.animation || entity.staticFrame !== undefined) continue;
    const shifted = Math.max(0, elapsedMs + (entity.animOffsetMs ?? 0));
    const frame = Math.floor(shifted / meta.animation.frameDurationMs) % meta.animation.frames;
    parts.push(`${entity.id}:${frame}`);
  }

  if (scene.lightingMode === "night") {
    const shimmer = Math.sin(elapsedMs / 900) > 0.45 ? 1 : 0;
    parts.push(`shimmer:${shimmer}`);
  }

  return parts.join("|");
}

export interface AnimationControllerOptions {
  scene: AlleySceneModel;
  reducedMotion: boolean;
  onFrame: (elapsedMs: number) => void;
}

/**
 * Legacy lightweight RAF loop for static-entity animations (kept for compatibility).
 */
export function startAlleyAnimationLoop(options: AnimationControllerOptions): () => void {
  const { scene, reducedMotion, onFrame } = options;

  onFrame(0);
  if (reducedMotion) {
    return () => {};
  }

  let rafId = 0;
  let lastSignature = computeAnimationSignature(scene, 0, false);
  const startTime = performance.now();
  let stopped = false;

  const tick = (now: number): void => {
    if (stopped) return;
    if (!document.hidden) {
      const elapsed = now - startTime;
      const sig = computeAnimationSignature(scene, elapsed, false);
      if (sig !== lastSignature) {
        lastSignature = sig;
        onFrame(elapsed);
      }
    }
    rafId = window.requestAnimationFrame(tick);
  };

  const handleVisibility = (): void => {
    if (!document.hidden && !stopped) {
      const elapsed = performance.now() - startTime;
      const sig = computeAnimationSignature(scene, elapsed, false);
      if (sig !== lastSignature) {
        lastSignature = sig;
        onFrame(elapsed);
      }
    }
  };

  document.addEventListener("visibilitychange", handleVisibility);
  rafId = window.requestAnimationFrame(tick);

  return () => {
    stopped = true;
    window.cancelAnimationFrame(rafId);
    document.removeEventListener("visibilitychange", handleVisibility);
  };
}

export interface LivingSimulationLoopOptions {
  scene: AlleySceneModel;
  reducedMotion: boolean;
  freezeClock?: boolean;
  /** Optional minimum ms between Canvas redraws (default 33ms ≈ 30fps) */
  frameIntervalMs?: number;
  onRender: (elapsedMs: number, dynamicEntities: SceneEntity[], sim: SimulationState) => void;
}

/**
 * Delta-time requestAnimationFrame loop driving the living neighborhood simulation:
 * - Zero React state updates per frame
 * - Clamps delta time (`<= SIMULATION_CAPS.MAX_DT_MS`) after tab suspension
 * - Pauses cleanly when `document.hidden === true`
 * - Immediately paints deterministic `t = 0` frame and halts when `reducedMotion` or `freezeClock` is enabled
 */
export function startLivingSimulationLoop(options: LivingSimulationLoopOptions): () => void {
  const { scene, reducedMotion, freezeClock = false, frameIntervalMs = 33, onRender } = options;

  const sim = createInitialSimulation(scene);
  onRender(0, projectSimulationEntities(sim), sim);

  if (reducedMotion || freezeClock) {
    return () => {};
  }

  let rafId = 0;
  let stopped = false;
  let lastNow = performance.now();
  let accumulatorMs = 0;

  const tick = (now: number): void => {
    if (stopped) return;
    if (document.hidden) {
      lastNow = now;
      rafId = window.requestAnimationFrame(tick);
      return;
    }

    const rawDt = now - lastNow;
    lastNow = now;
    const clampedDt = Math.max(0, Math.min(rawDt, SIMULATION_CAPS.MAX_DT_MS));
    stepSimulation(sim, clampedDt, scene);

    accumulatorMs += clampedDt;
    if (accumulatorMs >= frameIntervalMs) {
      accumulatorMs = accumulatorMs % frameIntervalMs;
      onRender(sim.elapsedMs, projectSimulationEntities(sim), sim);
    }

    rafId = window.requestAnimationFrame(tick);
  };

  const handleVisibility = (): void => {
    if (!document.hidden && !stopped) {
      lastNow = performance.now();
      accumulatorMs = 0;
      onRender(sim.elapsedMs, projectSimulationEntities(sim), sim);
    }
  };

  document.addEventListener("visibilitychange", handleVisibility);
  rafId = window.requestAnimationFrame(tick);

  return () => {
    stopped = true;
    window.cancelAnimationFrame(rafId);
    document.removeEventListener("visibilitychange", handleVisibility);
  };
}
