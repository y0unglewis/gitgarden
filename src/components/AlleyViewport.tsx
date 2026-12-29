"use client";

import { useEffect, useRef, useState } from "react";
import { AssetLoader, type LoadedAssetAtlas } from "@/assets/loader";
import type { AlleySceneModel } from "@/engine/scene-types";
import { SCENE_HEIGHT, SCENE_WIDTH } from "@/engine/tilemap";
import { startAlleyAnimationLoop } from "@/renderer/animation-loop";
import {
  canPanCamera,
  clampCamera,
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
  onViewportResize: (width: number, height: number) => void;
  onCameraChange: (next: CameraState) => void;
}

export function AlleyViewport({
  scene,
  fixtureId,
  camera,
  viewportW,
  viewportH,
  onViewportResize,
  onCameraChange,
}: AlleyViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loaderRef = useRef<AssetLoader | null>(null);
  const cacheRef = useRef<WorldRenderCache | null>(null);
  const cameraRef = useRef<CameraState>(camera);
  const viewportRef = useRef({ width: viewportW, height: viewportH });
  const lightingRef = useRef(scene.lightingMode);
  const dragRef = useRef<{ active: boolean; pointerId: number; lastX: number; lastY: number }>({
    active: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
  });

  const [atlas, setAtlas] = useState<LoadedAssetAtlas | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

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
    );
  };

  // Detect prefers-reduced-motion live
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Observe container resize reliably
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

  // Load and cache all PNG sprite sheets once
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

  // Render scene into offscreen WorldRenderCache + lightweight discrete-frame animation loop
  useEffect(() => {
    if (!atlas) return;
    if (!cacheRef.current) {
      cacheRef.current = new WorldRenderCache();
    }
    const cache = cacheRef.current;

    const stop = startAlleyAnimationLoop({
      scene,
      reducedMotion,
      onFrame: (elapsedMs) => {
        cache.renderFrame(scene, atlas, elapsedMs, reducedMotion);
        blitNow();
      },
    });

    return stop;
  }, [scene, atlas, reducedMotion]);

  // Instant zero-cost re-blit on camera pan/zoom or viewport resize
  useEffect(() => {
    if (!atlas || !cacheRef.current) return;
    blitNow();
  }, [camera, viewportW, viewportH, atlas]);

  const pannable = canPanCamera(camera, viewportW, viewportH, SCENE_WIDTH, SCENE_HEIGHT);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pannable || e.button !== 0) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastX: e.clientX,
      lastY: e.clientY,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    if (dx === 0 && dy === 0) return;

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

  const endDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    dragRef.current.active = false;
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
    onCameraChange(clampCamera(next, viewportRef.current.width, viewportRef.current.height, SCENE_WIDTH, SCENE_HEIGHT));
  };

  const ariaDescription = `Fullscreen pixel-art Vietnamese neighborhood at ${scene.lightingMode}: ${scene.moodCaption}. ${scene.counts.seatedCustomers} seated customers, ${scene.counts.standingCustomers} standing, ${scene.counts.vehicles} parked vehicles, ${scene.counts.pedestrians} pedestrians.`;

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
        data-reduced-motion={reducedMotion ? "true" : "false"}
        data-ready={atlas ? "true" : "false"}
        data-zoom={camera.zoom.toFixed(2)}
        data-world-width={String(SCENE_WIDTH)}
        data-world-height={String(SCENE_HEIGHT)}
        data-center-x={camera.centerX.toFixed(1)}
        data-center-y={camera.centerY.toFixed(1)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onWheel={handleWheel}
        className={`pixel-canvas block h-full w-full ${
          pannable ? (isDragging ? "cursor-grabbing" : "cursor-grab") : "cursor-default"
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
