"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AssetLoader, type LoadedAssetAtlas } from "@/assets/loader";
import type { AlleySceneModel, InteractiveSpot } from "@/engine/scene-types";
import { createInitialSimulation, projectSimulationEntities } from "@/engine/simulation/simulation-engine";
import type { SimulationState } from "@/engine/simulation/types";
import { SCENE_HEIGHT, SCENE_WIDTH } from "@/engine/tilemap";
import { startLivingSimulationLoop } from "@/renderer/animation-loop";
import {
  canPanCamera,
  clampCamera,
  hitTestInteractiveSpots,
  panCamera,
  setZoomCamera,
  stepZoomCamera,
  type CameraState,
} from "@/renderer/camera";
import { blitWorldToViewport, WorldRenderCache } from "@/renderer/canvas-renderer";

interface AlleyViewportProps {
  scene: AlleySceneModel;
  fixtureId: string;
  camera: CameraState;
  viewportW: number;
  viewportH: number;
  freezeClock?: boolean;
  onViewportResize: (width: number, height: number) => void;
  onCameraChange: (next: CameraState) => void;
  onSelectInteractiveSpot: (spotId: InteractiveSpot["id"]) => void;
}

type AssetLoadState = "loading" | "ready" | "error";

export function AlleyViewport({
  scene,
  fixtureId,
  camera,
  viewportW,
  viewportH,
  freezeClock = false,
  onViewportResize,
  onCameraChange,
  onSelectInteractiveSpot,
}: AlleyViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loaderRef = useRef<AssetLoader | null>(null);
  const cacheRef = useRef<WorldRenderCache | null>(null);
  const cameraRef = useRef<CameraState>(camera);
  const viewportRef = useRef({ width: viewportW, height: viewportH });
  const sceneRef = useRef<AlleySceneModel>(scene);
  const simRef = useRef<{ seed: number; state: SimulationState } | null>(null);
  const renderCountRef = useRef(0);
  const hoveredSpotRef = useRef<InteractiveSpot | null>(null);
  const onCameraChangeRef = useRef(onCameraChange);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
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

  const [atlas, setAtlas] = useState<LoadedAssetAtlas | null>(null);
  const [assetState, setAssetState] = useState<AssetLoadState>("loading");
  const [missingCount, setMissingCount] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverSpotId, setHoverSpotId] = useState<string | null>(null);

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

    blitWorldToViewport(
      ctx,
      cache.frameCanvas,
      cameraRef.current,
      width,
      height,
      dpr,
      sceneRef.current.lightingMode,
      hoveredSpotRef.current,
    );
  }, []);

  const applyLoadedAtlas = useCallback((loaded: LoadedAssetAtlas) => {
    setAtlas(loaded);
    const count = loaded.missing.size;
    setMissingCount(count);
    setAssetState(count === 0 ? "ready" : "error");
  }, []);

  const handleRetryAssets = useCallback(() => {
    const loader = loaderRef.current ?? new AssetLoader();
    loaderRef.current = loader;
    setAssetState("loading");
    loader.retryFailed().then((loaded) => {
      applyLoadedAtlas(loaded);
    });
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
    const loader = loaderRef.current ?? new AssetLoader();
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

  // Attach native non-passive wheel listener once so preventDefault() triggers zero console warnings
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dir = e.deltaY < 0 ? "in" : "out";
      const next = stepZoomCamera(
        cameraRef.current,
        dir,
        viewportRef.current.width,
        viewportRef.current.height,
        SCENE_WIDTH,
        SCENE_HEIGHT,
      );
      onCameraChangeRef.current(
        clampCamera(next, viewportRef.current.width, viewportRef.current.height, SCENE_WIDTH, SCENE_HEIGHT),
      );
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      canvas.removeEventListener("wheel", onWheel);
    };
  }, []);

  // Preserve live SimulationState and running RAF loop across lighting-period changes.
  // Only reseed/restart when the daily/activity seed, atlas, or motion settings actually change.
  useEffect(() => {
    if (!atlas) return;
    if (!cacheRef.current) {
      cacheRef.current = new WorldRenderCache();
    }
    const cache = cacheRef.current;

    if (!simRef.current || simRef.current.seed !== sceneRef.current.seed) {
      simRef.current = {
        seed: sceneRef.current.seed,
        state: createInitialSimulation(sceneRef.current),
      };
    }

    const stop = startLivingSimulationLoop({
      scene: sceneRef.current,
      getScene: () => sceneRef.current,
      initialSim: simRef.current.state,
      reducedMotion,
      freezeClock,
      onRender: (elapsedMs, dynamicEntities, sim) => {
        const t0 = performance.now();
        cache.renderFrame(sceneRef.current, atlas, elapsedMs, reducedMotion, dynamicEntities);
        blitNow();
        const renderMs = performance.now() - t0;
        renderCountRef.current += 1;
        const canvas = canvasRef.current;
        if (canvas) {
          canvas.dataset.npcCount = String(sim.npcs.length);
          canvas.dataset.animalCount = String(sim.animals.length);
          canvas.dataset.trafficCount = String(sim.traffic.length);
          canvas.dataset.simElapsed = String(Math.round(sim.elapsedMs));
          canvas.dataset.simFrozen = reducedMotion || freezeClock ? "true" : "false";
          canvas.dataset.renderFrames = String(renderCountRef.current);
          canvas.dataset.lastRenderMs = renderMs.toFixed(2);
        }
      },
    });

    return stop;
  }, [scene.seed, atlas, reducedMotion, freezeClock, blitNow]);

  // Repaint immediately when automatic lighting period or Room 17 lighting changes
  // without restarting the simulation loop or touching entity positions.
  useEffect(() => {
    if (!atlas || !cacheRef.current || !simRef.current) return;
    const sim = simRef.current.state;
    cacheRef.current.renderFrame(
      sceneRef.current,
      atlas,
      sim.elapsedMs,
      reducedMotion,
      projectSimulationEntities(sim),
    );
    blitNow();
  }, [scene.lightingMode, scene.room17Lit, atlas, reducedMotion, blitNow]);

  useEffect(() => {
    if (!atlas || !cacheRef.current) return;
    blitNow();
  }, [camera, viewportW, viewportH, atlas, hoverSpotId, blitNow]);

  const pannable = canPanCamera(camera, viewportW, viewportH, SCENE_WIDTH, SCENE_HEIGHT);

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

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
      // Synthetic pointer events may not hold an active pointer capture
    }

    if (activePointersRef.current.size === 2) {
      // Cancel any single-pointer drag/click when entering two-finger pinch gesture
      dragRef.current.active = false;
      dragRef.current.moved = true;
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

    // Handle active two-finger pinch-to-zoom smoothly without interfering with browser zoom
    if (activePointersRef.current.size >= 2 && pinchRef.current) {
      const dist = getTwoPointerDistance();
      if (dist > 4) {
        const targetZoom = pinchRef.current.initialZoom * (dist / pinchRef.current.initialDist);
        const next = setZoomCamera(
          cameraRef.current,
          targetZoom,
          viewportRef.current.width,
          viewportRef.current.height,
          SCENE_WIDTH,
          SCENE_HEIGHT,
        );
        onCameraChange(next);
      }
      return;
    }

    const local = getLocalCoords(e);

    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) {
      const hit = hitTestInteractiveSpots(
        local.x,
        local.y,
        scene.interactiveSpots,
        cameraRef.current,
        viewportRef.current.width,
        viewportRef.current.height,
        SCENE_WIDTH,
        SCENE_HEIGHT,
      );
      if (hit?.id !== hoveredSpotRef.current?.id) {
        hoveredSpotRef.current = hit;
        setHoverSpotId(hit?.id ?? null);
      }
      return;
    }

    const totalDist = Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY);
    if (totalDist >= 6) {
      dragRef.current.moved = true;
      setIsDragging(true);
    }

    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;

    if (!pannable || !dragRef.current.moved || (dx === 0 && dy === 0)) return;

    const next = panCamera(
      cameraRef.current,
      dx,
      dy,
      viewportRef.current.width,
      viewportRef.current.height,
      SCENE_WIDTH,
      SCENE_HEIGHT,
    );
    onCameraChange(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    const wasClick = !dragRef.current.moved;
    dragRef.current.active = false;
    dragRef.current.moved = false;
    dragRef.current.pointerId = -1;
    setIsDragging(false);

    if (wasClick) {
      const local = getLocalCoords(e);
      const hit = hitTestInteractiveSpots(
        local.x,
        local.y,
        scene.interactiveSpots,
        cameraRef.current,
        viewportRef.current.width,
        viewportRef.current.height,
        SCENE_WIDTH,
        SCENE_HEIGHT,
      );
      if (hit) {
        onSelectInteractiveSpot(hit.id);
      }
    }
  };

  /** Canceled pointer gestures MUST reset drag/pinch state and NEVER trigger a noticeboard click. */
  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchRef.current = null;
    }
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

  const ariaDescription = `Fullscreen pixel-art Vietnamese neighborhood at ${scene.lightingMode}: ${scene.moodCaption}. Includes Komorebi bookshop, grocery, Residence No. 17, Cà Phê Hẻm, repair shop, Hẻm 18, and HCMUTE campus entrance.`;

  const containerBg =
    scene.lightingMode === "night"
      ? "bg-[#161d2e]"
      : scene.lightingMode === "dusk"
        ? "bg-[#2b3556]"
        : scene.lightingMode === "dawn"
          ? "bg-[#5f7ea0]"
          : "bg-[#8cb4c9]";

  return (
    <div
      ref={containerRef}
      className={`fixed inset-0 h-[100dvh] w-screen overflow-hidden ${containerBg}`}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaDescription}
        data-testid="alley-canvas"
        data-fixture={fixtureId}
        data-lighting={scene.lightingMode}
        data-room17-lit={scene.room17Lit ? "true" : "false"}
        data-reduced-motion={reducedMotion ? "true" : "false"}
        data-ready={assetState === "ready" ? "true" : "false"}
        data-asset-state={assetState}
        data-zoom={camera.zoom.toFixed(2)}
        data-world-width={String(SCENE_WIDTH)}
        data-world-height={String(SCENE_HEIGHT)}
        data-center-x={camera.centerX.toFixed(1)}
        data-center-y={camera.centerY.toFixed(1)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={() => {
          hoveredSpotRef.current = null;
          setHoverSpotId(null);
        }}
        className={`pixel-canvas block h-full w-full ${
          hoverSpotId
            ? "cursor-pointer"
            : pannable
              ? isDragging
                ? "cursor-grabbing"
                : "cursor-grab"
              : "cursor-default"
        }`}
      />
      {assetState === "loading" && !atlas && (
        <div
          data-testid="asset-loading-banner"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#1c2330]/80 text-xs font-mono uppercase tracking-widest text-[#f3ecdf]"
        >
          Loading Vietnamese Alley...
        </div>
      )}
      {assetState === "error" && (
        <div
          role="alert"
          data-testid="asset-error-banner"
          className="fixed left-1/2 top-20 z-30 flex -translate-x-1/2 items-center gap-3 rounded-sm border border-[#b4462c] bg-[#2a1a17]/95 px-3.5 py-2 text-xs text-[#fbf2e4] shadow-lg"
        >
          <span>
            {missingCount} sprite sheet{missingCount === 1 ? "" : "s"} failed to load.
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
