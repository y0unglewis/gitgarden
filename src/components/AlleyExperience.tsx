"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_FIXTURE_ID,
  DEMO_FIXTURE_MAP,
  type DemoFixtureId,
} from "@/domain/activity/fixtures";
import { buildAlleyScene } from "@/engine/alley-engine";
import type { LightingMode } from "@/engine/scene-types";
import { SCENE_HEIGHT, SCENE_WIDTH } from "@/engine/tilemap";
import {
  clampCamera,
  createDefaultCamera,
  createFitCamera,
  stepZoomCamera,
  type CameraState,
} from "@/renderer/camera";
import { AlleyViewport } from "./AlleyViewport";
import { BottomHud } from "./BottomHud";
import { InfoPanel } from "./InfoPanel";
import { TopHud } from "./TopHud";

export function AlleyExperience() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [fixtureId, setFixtureId] = useState<DemoFixtureId>(DEFAULT_FIXTURE_ID);
  const [lightingMode, setLightingMode] = useState<LightingMode>("day");
  const [focusMode, setFocusMode] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [fixturesOpen, setFixturesOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenNotice, setFullscreenNotice] = useState<string | null>(null);

  const [viewport, setViewport] = useState({ width: 1366, height: 768 });
  const hasInitializedCamera = useRef(false);
  const [camera, setCamera] = useState<CameraState>(() =>
    createDefaultCamera(1366, 768, SCENE_WIDTH, SCENE_HEIGHT),
  );

  const activity = DEMO_FIXTURE_MAP[fixtureId];
  const scene = useMemo(
    () => buildAlleyScene(activity, { lightingMode }),
    [activity, lightingMode],
  );

  // Sync browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Keyboard shortcuts: F toggles Focus Mode, Esc restores UI or closes popovers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "f" || e.key === "F") {
        setFocusMode((prev) => !prev);
      } else if (e.key === "Escape") {
        if (focusMode) {
          setFocusMode(false);
        } else if (infoOpen) {
          setInfoOpen(false);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [focusMode, infoOpen]);

  const handleViewportResize = useCallback((width: number, height: number) => {
    setViewport({ width, height });
    setCamera((prev) => {
      if (!hasInitializedCamera.current) {
        hasInitializedCamera.current = true;
        return createDefaultCamera(width, height, SCENE_WIDTH, SCENE_HEIGHT);
      }
      return clampCamera(prev, width, height, SCENE_WIDTH, SCENE_HEIGHT);
    });
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    setFullscreenNotice(null);
    const el = rootRef.current;
    if (!el) return;

    if (typeof document.fullscreenEnabled === "boolean" && !document.fullscreenEnabled) {
      setFullscreenNotice("Fullscreen is unavailable in this browser; viewport fill is active.");
      return;
    }

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (typeof el.requestFullscreen === "function") {
        await el.requestFullscreen();
      } else {
        setFullscreenNotice("Fullscreen is unavailable in this browser; viewport fill is active.");
      }
    } catch {
      setFullscreenNotice("Fullscreen request was declined; viewport fill remains active.");
    }
  }, []);

  const handleZoomIn = useCallback(() => {
    setCamera((prev) =>
      stepZoomCamera(prev, "in", viewport.width, viewport.height, SCENE_WIDTH, SCENE_HEIGHT),
    );
  }, [viewport]);

  const handleZoomOut = useCallback(() => {
    setCamera((prev) =>
      stepZoomCamera(prev, "out", viewport.width, viewport.height, SCENE_WIDTH, SCENE_HEIGHT),
    );
  }, [viewport]);

  const handleFit = useCallback(() => {
    setCamera(createFitCamera(viewport.width, viewport.height, SCENE_WIDTH, SCENE_HEIGHT));
  }, [viewport]);

  const handleReset = useCallback(() => {
    setCamera(createDefaultCamera(viewport.width, viewport.height, SCENE_WIDTH, SCENE_HEIGHT));
  }, [viewport]);

  return (
    <main
      ref={rootRef}
      data-testid="alley-experience"
      data-focus-mode={focusMode ? "true" : "false"}
      className="relative h-[100dvh] w-screen overflow-hidden"
    >
      {/* Full-Viewport Interactive 960x540 Pixel-Art Neighborhood */}
      <AlleyViewport
        scene={scene}
        fixtureId={fixtureId}
        camera={camera}
        viewportW={viewport.width}
        viewportH={viewport.height}
        onViewportResize={handleViewportResize}
        onCameraChange={setCamera}
      />

      {/* Focus Mode minimal restore control */}
      {focusMode ? (
        <button
          type="button"
          data-testid="exit-focus-btn"
          onClick={() => setFocusMode(false)}
          className={`fixed right-3 top-3 z-30 rounded-sm border px-3 py-1.5 text-xs font-medium opacity-80 hover:opacity-100 transition-opacity ${
            lightingMode === "night" ? "hud-night" : "hud-day"
          }`}
        >
          Exit Focus
        </button>
      ) : (
        <>
          <TopHud
            lightingMode={lightingMode}
            isFullscreen={isFullscreen}
            fullscreenNotice={fullscreenNotice}
            infoOpen={infoOpen}
            onSelectLighting={setLightingMode}
            onToggleFullscreen={handleToggleFullscreen}
            onEnterFocusMode={() => {
              setInfoOpen(false);
              setFocusMode(true);
            }}
            onToggleInfo={() => setInfoOpen((prev) => !prev)}
          />

          {infoOpen && (
            <InfoPanel
              lightingMode={lightingMode}
              onClose={() => setInfoOpen(false)}
            />
          )}

          <BottomHud
            activity={activity}
            scene={scene}
            fixtureId={fixtureId}
            lightingMode={lightingMode}
            camera={camera}
            summaryOpen={summaryOpen}
            fixturesOpen={fixturesOpen}
            onToggleSummary={() => setSummaryOpen((prev) => !prev)}
            onToggleFixtures={() => setFixturesOpen((prev) => !prev)}
            onSelectFixture={setFixtureId}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            onFit={handleFit}
            onReset={handleReset}
          />
        </>
      )}
    </main>
  );
}
