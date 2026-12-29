import { getSpriteMeta, type SpriteId } from "@/assets/registry";
import type { AlleySceneModel } from "@/engine/scene-types";

/**
 * Computes a compact signature string representing the exact discrete animation
 * frame of every animated entity + nocturnal light shimmer step.
 * Used to avoid unnecessary full-scene canvas redraws at 60fps.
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
 * Starts a lightweight requestAnimationFrame loop that:
 * - redraws ONLY when discrete animation frames change,
 * - pauses cleanly when the document tab is hidden,
 * - stops immediately when prefers-reduced-motion is active.
 */
export function startAlleyAnimationLoop(options: AnimationControllerOptions): () => void {
  const { scene, reducedMotion, onFrame } = options;

  // Always paint the initial crisp static frame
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
