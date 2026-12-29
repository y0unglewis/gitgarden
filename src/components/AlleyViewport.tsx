"use client";

import { useEffect, useRef, useState } from "react";
import { AssetLoader, type LoadedAssetAtlas } from "@/assets/loader";
import type { AlleySceneModel, InteractiveSpot } from "@/engine/scene-types";
import { SCENE_HEIGHT, SCENE_WIDTH } from "@/engine/tilemap";
import { startLivingSimulationLoop } from "@/renderer/animation-loop";
import {
  canPanCamera,
  clampCamera,
  hitTestInteractiveSpots,
  panCamera,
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
  const lightingRef = useRef(scene.lightingMode);
  const hoveredSpotRef = useRef<InteractiveSpot | null>(null);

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

  const [atlas, setAtlas] = useState<LoadedAssetAtlas | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverSpotId, setHoverSpotId] = useState<string | null>(null);

  cameraRef.current = camera;
  viewportRef.current = { width: viewportW, height: viewportH };
  lightingRef.current = scene.lightingMode;

  const blitNow = () => {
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
      lightingRef.current,
      hoveredSpotRef.current,
    );
  };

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
    loader.loadAll().then((loaded) => {
      if (!active) return;
      setAtlas(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!atlas) return;
    if (!cacheRef.current) {
      cacheRef.current = new WorldRenderCache();
    }
    const cache = cacheRef.current;

    const stop = startLivingSimulationLoop({
      scene,
      reducedMotion,
      freezeClock,
      onRender: (elapsedMs, dynamicEntities, sim) => {
        cache.renderFrame(scene, atlas, elapsedMs, reducedMotion, dynamicEntities);
        const canvas = canvasRef.current;
        if (canvas) {
          canvas.dataset.npcCount = String(sim.npcs.length);
          canvas.dataset.animalCount = String(sim.animals.length);
          canvas.dataset.trafficCount = String(sim.traffic.length);
          canvas.dataset.simFrozen = reducedMotion || freezeClock ? "true" : "false";
        }
        blitNow();
      },
    });

    return stop;
  }, [scene, atlas, reducedMotion, freezeClock]);

  useEffect(() => {
    if (!atlas || !cacheRef.current) return;
    blitNow();
  }, [camera, viewportW, viewportH, atlas, hoverSpotId]);

  const pannable = canPanCamera(camera, viewportW, viewportH, SCENE_WIDTH, SCENE_HEIGHT);

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events may not hold an active pointer capture
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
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
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    const wasClick = !dragRef.current.moved;
    dragRef.current.active = false;
    dragRef.current.moved = false;
    setIsDragging(false);

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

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

  /** Canceled pointer gestures MUST reset drag state and NEVER trigger a noticeboard click. */
  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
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

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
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
    onCameraChange(
      clampCamera(next, viewportRef.current.width, viewportRef.current.height, SCENE_WIDTH, SCENE_HEIGHT),
    );
  };

  const ariaDescription = `Fullscreen pixel-art Vietnamese neighborhood at ${scene.lightingMode}: ${scene.moodCaption}. Includes Komorebi bookshop, grocery, Residence No. 17, Cà Phê Hẻm, repair shop, Hẻm 18, and HCMUTE campus entrance.`;

  return (
    <div
      ref={containerRef}
      className={`fixed inset-0 h-[100dvh] w-screen overflow-hidden ${
        scene.lightingMode === "night" ? "bg-[#161d2e]" : "bg-[#8cb4c9]"
      }`}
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
        data-ready={atlas ? "true" : "false"}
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
        onWheel={handleWheel}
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
      {!atlas && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#1c2330]/80 text-xs font-mono uppercase tracking-widest text-[#f3ecdf]">
          Loading Vietnamese Alley...
        </div>
      )}
    </div>
  );
}
