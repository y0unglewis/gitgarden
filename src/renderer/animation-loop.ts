import type { AlleySceneModel, SceneEntity } from "@/engine/scene-types";
import {
  SIMULATION_CAPS,
  createInitialSimulation,
  projectSimulationEntities,
  stepSimulation,
} from "@/engine/simulation/simulation-engine";
import type { SimulationState } from "@/engine/simulation/types";

export interface LivingSimulationLoopOptions {
  scene: AlleySceneModel;
  getScene?: () => AlleySceneModel;
  initialSim?: SimulationState;
  reducedMotion: boolean;
  freezeClock?: boolean;
  /** Optional minimum ms between Canvas redraws (default 33ms ~ 30fps) */
  frameIntervalMs?: number;
  onRender: (elapsedMs: number, dynamicEntities: SceneEntity[], sim: SimulationState) => void;
}

/**
 * Delta-time requestAnimationFrame loop driving the living neighborhood simulation:
 * - Zero React state updates per frame
 * - Bounded fixed-timestep advance via stepSimulation (MAX_DT_MS = 100ms)
 * - Preserves live SimulationState when passed via `initialSim` (e.g. Day/Night switch)
 * - Pauses cleanly when `document.hidden === true`
 * - Immediately paints deterministic frame and halts when `reducedMotion` or `freezeClock` is enabled
 */
export function startLivingSimulationLoop(options: LivingSimulationLoopOptions): () => void {
  const {
    scene,
    getScene = () => scene,
    initialSim,
    reducedMotion,
    freezeClock = false,
    frameIntervalMs = 33,
    onRender,
  } = options;

  const sim = initialSim ?? createInitialSimulation(scene);
  onRender(sim.elapsedMs, projectSimulationEntities(sim), sim);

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
    stepSimulation(sim, clampedDt, getScene());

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
