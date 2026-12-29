"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HdAssetLoader, type LoadedHdAtlas } from "@/hd/hd-loader";
import { HD_WORLD_HEIGHT, HD_WORLD_WIDTH } from "@/hd/hd-registry";
import { blitHdWorldToViewport, HdWorldRenderCache } from "@/hd/hd-renderer";
import type { HdSceneModel } from "@/hd/hd-scene";
import {
  createInitialHdSimulation,
  HD_SIMULATION_CAPS,
  projectHdSimulationEntities,
  stepHdSimulation,
  type HdSimulationState,
} from "@/hd/hd-simulation";
import {
  canPanCamera,
  clampCamera,
  panCamera,
  setZoomCamera,
  stepZoomCamera,
  type CameraState,
} from "@/renderer/camera";

interface HdAlleyViewportProps {
  scene: HdSceneModel;
  fixtureId: string;
  camera: CameraState;
  viewportW: number;
  viewportH: number;
  freezeClock?: boolean;
  onViewportResize: (width: number, height: number) => void;
  onCameraChange: (next: CameraState) => void;
}

type AssetLoadState = "loading" | "ready" | "error";

export function HdAlleyViewport({
  scene,
  fixtureId,
  camera,
  viewportW,
  viewportH,
  freezeClock = false,
  onViewportResize,
  onCameraChange,
}: HdAlleyViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loaderRef = useRef<HdAssetLoader | null>(null);
  const cacheRef = useRef<HdWorldRenderCache | null>(null);
  const cameraRef = useRef<CameraState>(camera);
  const viewportRef = useRef({ width: viewportW, height: viewportH });
  const sceneRef = useRef<HdSceneModel>(scene);
  const simRef = useRef<{ seed: number; state: HdSimulationState } | null>(null);
  const renderCountRef = useRef(0);
  const onCameraChangeRef = useRef(onCameraChange);

  const dragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ initialDist: number; initialZoom: number } | null>(null);

  const [atlas, setAtlas] = useState<LoadedHdAtlas | null>(null);
  const [assetState, setAssetState] = useState<AssetLoadState>("loading");
  const [missingCount, setMissingCount] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  cameraRef.current = camera;
  viewportRef.current = { width: viewportW, height: viewportH };
  sceneRef.current = scene;
  onCameraChangeRef.current = onCameraChange;

  const blitNow = useCallback(() => {
    const canvas = canvasRef.current;
    const cache = cacheRef.current;
    if (!canvas || !cache) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const { width, height } = viewportRef.current;
    if (width <= 0 || height <= 0) return;

    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    blitHdWorldToViewport(
      ctx,
      cache.frameCanvas,
      cameraRef.current,
      width,
      height,
      dpr,
      sceneRef.current.lightingMode,
    );
  }, []);

  const applyLoadedAtlas = useCallback((loaded: LoadedHdAtlas) => {
    setAtlas(loaded);
    setMissingCount(loaded.missing.size);
    setAssetState(loaded.missing.size === 0 ? "ready" : "error");
  }, []);

  const handleRetryAssets = useCallback(() => {
    const loader = loaderRef.current ?? new HdAssetLoader();
    loaderRef.current = loader;
    setAssetState("loading");
    loader.retryFailed().then(applyLoadedAtlas);
  }, [applyLoadedAtlas]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const notify = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        onViewportResize(Math.round(rect.width), Math.round(rect.height));
      }
    };
    notify();
    const ro = new ResizeObserver(notify);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onViewportResize]);

  useEffect(() => {
    let active = true;
    const loader = loaderRef.current ?? new HdAssetLoader();
    loaderRef.current = loader;
    setAssetState("loading");
    loader.loadAll().then((loaded) => {
      if (!active) return;
      applyLoadedAtlas(loaded);
    });
    return () => {
      active = false;
    };
  }, [applyLoadedAtlas]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const next = stepZoomCamera(
        cameraRef.current,
        e.deltaY < 0 ? "in" : "out",
        viewportRef.current.width,
        viewportRef.current.height,
        HD_WORLD_WIDTH,
        HD_WORLD_HEIGHT,
      );
      onCameraChangeRef.current(
        clampCamera(next, viewportRef.current.width, viewportRef.current.height, HD_WORLD_WIDTH, HD_WORLD_HEIGHT),
      );
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  // Preserve live HD simulation state across automatic lighting period changes
  useEffect(() => {
    if (!atlas) return;
    if (!cacheRef.current) {
      cacheRef.current = new HdWorldRenderCache();
    }
    const cache = cacheRef.current;

    if (!simRef.current || simRef.current.seed !== sceneRef.current.seed) {
      simRef.current = {
        seed: sceneRef.current.seed,
        state: createInitialHdSimulation(sceneRef.current),
      };
    }

    const sim = simRef.current.state;
    const renderCurrent = () => {
      const t0 = performance.now();
      cache.renderFrame(
        sceneRef.current,
        atlas,
        sim.elapsedMs,
        reducedMotion,
        projectHdSimulationEntities(sim),
      );
      blitNow();
      const renderMs = performance.now() - t0;
      renderCountRef.current += 1;
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.dataset.npcCount = String(sim.npcs.length);
        canvas.dataset.trafficCount = String(sim.traffic.length);
        canvas.dataset.animalCount = String(sim.animals.length);
        canvas.dataset.simElapsed = String(Math.round(sim.elapsedMs));
        canvas.dataset.simFrozen = reducedMotion || freezeClock ? "true" : "false";
        canvas.dataset.renderFrames = String(renderCountRef.current);
        canvas.dataset.lastRenderMs = renderMs.toFixed(2);
      }
    };

    renderCurrent();

    if (reducedMotion || freezeClock) {
      return () => {};
    }

    let rafId = 0;
    let stopped = false;
    let lastNow = performance.now();

    const tick = (now: number) => {
      if (stopped) return;
      if (document.hidden) {
        lastNow = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      const rawDt = now - lastNow;
      lastNow = now;
      const clampedDt = Math.max(0, Math.min(rawDt, HD_SIMULATION_CAPS.MAX_DT_MS));
      stepHdSimulation(sim, clampedDt);
      renderCurrent();
      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (!document.hidden && !stopped) {
        lastNow = performance.now();
        renderCurrent();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    rafId = window.requestAnimationFrame(tick);
    return () => {
      stopped = true;
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [scene.seed, atlas, reducedMotion, freezeClock, blitNow]);

  // Repaint immediately when lightingMode changes without restarting simulation
  useEffect(() => {
    if (!atlas || !cacheRef.current || !simRef.current) return;
    const sim = simRef.current.state;
    const t0 = performance.now();
    cacheRef.current.renderFrame(
      sceneRef.current,
      atlas,
      sim.elapsedMs,
      reducedMotion,
      projectHdSimulationEntities(sim),
    );
    blitNow();
    const renderMs = performance.now() - t0;
    renderCountRef.current += 1;
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.dataset.renderFrames = String(renderCountRef.current);
      canvas.dataset.lastRenderMs = renderMs.toFixed(2);
    }
  }, [scene.lightingMode, atlas, reducedMotion, blitNow]);

  useEffect(() => {
    if (!atlas || !cacheRef.current) return;
    blitNow();
  }, [camera, viewportW, viewportH, atlas, blitNow]);

  const pannable = canPanCamera(camera, viewportW, viewportH, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);

  const getTwoPointerDistance = () => {
    const pts = Array.from(activePointersRef.current.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }

    if (activePointersRef.current.size === 2) {
      dragRef.current.active = false;
      setIsDragging(false);
      const dist = getTwoPointerDistance();
      if (dist > 4) {
        pinchRef.current = { initialDist: dist, initialZoom: cameraRef.current.zoom };
      }
      return;
    }

    if (activePointersRef.current.size === 1) {
      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: false,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (activePointersRef.current.size >= 2 && pinchRef.current) {
      const dist = getTwoPointerDistance();
      if (dist > 4) {
        const targetZoom = pinchRef.current.initialZoom * (dist / pinchRef.current.initialDist);
        onCameraChange(
          setZoomCamera(
            cameraRef.current,
            targetZoom,
            viewportRef.current.width,
            viewportRef.current.height,
            HD_WORLD_WIDTH,
            HD_WORLD_HEIGHT,
          ),
        );
      }
      return;
    }
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    if (Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY) >= 6) {
      dragRef.current.moved = true;
      setIsDragging(true);
    }
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    if (!pannable || !dragRef.current.moved || (dx === 0 && dy === 0)) return;
    onCameraChange(
      panCamera(
        cameraRef.current,
        dx,
        dy,
        viewportRef.current.width,
        viewportRef.current.height,
        HD_WORLD_WIDTH,
        HD_WORLD_HEIGHT,
      ),
    );
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) pinchRef.current = null;
    if (dragRef.current.pointerId === e.pointerId) {
      dragRef.current.active = false;
      dragRef.current.moved = false;
      dragRef.current.pointerId = -1;
    }
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const bg =
    scene.lightingMode === "night"
      ? "bg-[#141d38]"
      : scene.lightingMode === "dusk"
        ? "bg-[#296991]"
        : scene.lightingMode === "dawn"
          ? "bg-[#4b6b96]"
          : "bg-[#5d9ec4]";

  return (
    <div ref={containerRef} className={`fixed inset-0 h-[100dvh] w-screen overflow-hidden ${bg}`}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Experimental HD pixel-art Cà Phê Hẻm prototype at ${scene.lightingMode}: ${scene.moodCaption}`}
        data-testid="alley-canvas"
        data-art-mode="hd"
        data-fixture={fixtureId}
        data-lighting={scene.lightingMode}
        data-reduced-motion={reducedMotion ? "true" : "false"}
        data-ready={assetState === "ready" ? "true" : "false"}
        data-asset-state={assetState}
        data-zoom={camera.zoom.toFixed(2)}
        data-world-width={String(HD_WORLD_WIDTH)}
        data-world-height={String(HD_WORLD_HEIGHT)}
        data-center-x={camera.centerX.toFixed(1)}
        data-center-y={camera.centerY.toFixed(1)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className={`pixel-canvas block h-full w-full ${
          pannable ? (isDragging ? "cursor-grabbing" : "cursor-grab") : "cursor-default"
        }`}
      />
      {assetState === "loading" && !atlas && (
        <div
          data-testid="asset-loading-banner"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#1c2330]/80 text-xs font-mono uppercase tracking-widest text-[#f3ecdf]"
        >
          Loading HD Cà Phê Hẻm...
        </div>
      )}
      {assetState === "error" && (
        <div
          role="alert"
          data-testid="asset-error-banner"
          className="fixed left-1/2 top-20 z-30 flex -translate-x-1/2 items-center gap-3 rounded-sm border border-[#b4462c] bg-[#2a1a17]/95 px-3.5 py-2 text-xs text-[#fbf2e4] shadow-lg"
        >
          <span>
            {missingCount} HD sprite sheet{missingCount === 1 ? "" : "s"} failed to load.
          </span>
          <button
            type="button"
            data-testid="asset-retry-btn"
            onClick={handleRetryAssets}
            className="min-h-[32px] rounded-sm border border-[#e0a848] bg-[#b4462c] px-2.5 py-1 text-[11px] font-medium text-[#fbf5ea] hover:bg-[#9f3822]"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
