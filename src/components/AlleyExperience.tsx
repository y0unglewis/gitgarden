"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SITE_CONFIG } from "@/config/site";
import {
  DEFAULT_FIXTURE_ID,
  DEMO_FIXTURE_MAP,
  type DemoFixtureId,
} from "@/domain/activity/fixtures";
import { buildAlleyScene } from "@/engine/alley-engine";
import type { InteractiveSpot, LightingMode } from "@/engine/scene-types";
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
import { NoticeboardPanel } from "./NoticeboardPanel";
import { TopHud } from "./TopHud";

const FOCUS_PRESETS: Record<string, { centerX: number; centerY: number; zoom: number }> = {
  hcmute: { centerX: 836, centerY: 265, zoom: 3 },
  residence17: { centerX: 298, centerY: 206, zoom: 4 },
  komorebi: { centerX: 72, centerY: 326, zoom: 3.5 },
};

export function AlleyExperience() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [fixtureId, setFixtureId] = useState<DemoFixtureId>(DEFAULT_FIXTURE_ID);
  const [lightingMode, setLightingMode] = useState<LightingMode>("day");
  const [focusMode, setFocusMode] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [fixturesOpen, setFixturesOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [noticeboardOpen, setNoticeboardOpen] = useState(false);
  const [showCreatorCredit, setShowCreatorCredit] = useState(true);
  const [noticeboardMessage, setNoticeboardMessage] = useState<string>(
    SITE_CONFIG.defaultNoticeboardMessage,
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenNotice, setFullscreenNotice] = useState<string | null>(null);
  const [freezeClock, setFreezeClock] = useState(false);

  const [viewport, setViewport] = useState({ width: 1366, height: 768 });
  const hasInitializedCamera = useRef(false);
  const pendingFocusRef = useRef<string | null>(null);
  const [camera, setCamera] = useState<CameraState>(() =>
    createDefaultCamera(1366, 768, SCENE_WIDTH, SCENE_HEIGHT),
  );

  // Hydrate persisted user preferences & safe read-only preview query params after mount
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("freezeClock") === "1") {
        setFreezeClock(true);
      }
      const qpFixture = params.get("fixture") as DemoFixtureId | null;
      if (qpFixture && qpFixture in DEMO_FIXTURE_MAP) {
        setFixtureId(qpFixture);
      }
      const qpLighting = params.get("lighting");
      if (qpLighting === "day" || qpLighting === "night") {
        setLightingMode(qpLighting);
      }
      const qpFocus = params.get("focus");
      if (qpFocus && qpFocus in FOCUS_PRESETS) {
        pendingFocusRef.current = qpFocus;
        const preset = FOCUS_PRESETS[qpFocus]!;
        setCamera(
          clampCamera(
            { ...preset, isFitMode: false },
            viewport.width,
            viewport.height,
            SCENE_WIDTH,
            SCENE_HEIGHT,
          ),
        );
      }

      const storedCredit = window.localStorage.getItem(SITE_CONFIG.storageKeys.showCreatorCredit);
      if (storedCredit === "false") setShowCreatorCredit(false);
      else if (storedCredit === "true") setShowCreatorCredit(true);

      const storedNote = window.localStorage.getItem(SITE_CONFIG.storageKeys.noticeboardNote);
      if (storedNote && storedNote.trim().length > 0) {
        setNoticeboardMessage(storedNote.trim().slice(0, 180));
      }
    } catch {
      // Ignore storage errors in restricted browsing contexts
    }
    // Run strictly once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Restrict debug globals to non-production builds only
  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      return;
    }
    const win = window as unknown as {
      __GITHEM_DEBUG__?: {
        setCamera: (centerX: number, centerY: number, zoom: number) => void;
        setFreezeClock: (frozen: boolean) => void;
        getCamera: () => CameraState;
      };
    };
    win.__GITHEM_DEBUG__ = {
      setCamera: (centerX, centerY, zoom) => {
        setCamera(
          clampCamera(
            { centerX, centerY, zoom, isFitMode: false },
            viewport.width,
            viewport.height,
            SCENE_WIDTH,
            SCENE_HEIGHT,
          ),
        );
      },
      setFreezeClock: (frozen) => setFreezeClock(frozen),
      getCamera: () => camera,
    };
    return () => {
      delete win.__GITHEM_DEBUG__;
    };
  }, [camera, viewport]);

  const handleToggleCreatorCredit = useCallback((next: boolean) => {
    setShowCreatorCredit(next);
    try {
      window.localStorage.setItem(SITE_CONFIG.storageKeys.showCreatorCredit, next ? "true" : "false");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSaveNoticeboardMessage = useCallback((next: string) => {
    setNoticeboardMessage(next);
    try {
      window.localStorage.setItem(SITE_CONFIG.storageKeys.noticeboardNote, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleResetNoticeboardMessage = useCallback(() => {
    setNoticeboardMessage(SITE_CONFIG.defaultNoticeboardMessage);
    try {
      window.localStorage.removeItem(SITE_CONFIG.storageKeys.noticeboardNote);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const activity = DEMO_FIXTURE_MAP[fixtureId];
  const scene = useMemo(
    () => buildAlleyScene(activity, { lightingMode }),
    [activity, lightingMode],
  );

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Always allow Escape to close dialogs / Focus Mode even when an input or textarea has focus
      if (e.key === "Escape") {
        if (noticeboardOpen) {
          e.preventDefault();
          setNoticeboardOpen(false);
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
        } else if (infoOpen) {
          setInfoOpen(false);
        } else if (fixturesOpen || summaryOpen) {
          setFixturesOpen(false);
          setSummaryOpen(false);
        } else if (focusMode) {
          setFocusMode(false);
        }
        return;
      }

      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "f" || e.key === "F") {
        setFocusMode((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [focusMode, infoOpen, noticeboardOpen, fixturesOpen, summaryOpen]);

  const handleViewportResize = useCallback((width: number, height: number) => {
    setViewport({ width, height });
    setCamera((prev) => {
      if (!hasInitializedCamera.current) {
        hasInitializedCamera.current = true;
        const focusKey = pendingFocusRef.current;
        if (focusKey && focusKey in FOCUS_PRESETS) {
          return clampCamera(
            { ...FOCUS_PRESETS[focusKey]!, isFitMode: false },
            width,
            height,
            SCENE_WIDTH,
            SCENE_HEIGHT,
          );
        }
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

  const handleSelectInteractiveSpot = useCallback((spotId: InteractiveSpot["id"]) => {
    if (spotId === "noticeboard") {
      setInfoOpen(false);
      setNoticeboardOpen(true);
    }
  }, []);

  return (
    <main
      ref={rootRef}
      data-testid="alley-experience"
      data-focus-mode={focusMode ? "true" : "false"}
      className="relative h-[100dvh] w-screen overflow-hidden"
    >
      <AlleyViewport
        scene={scene}
        fixtureId={fixtureId}
        camera={camera}
        viewportW={viewport.width}
        viewportH={viewport.height}
        freezeClock={freezeClock}
        onViewportResize={handleViewportResize}
        onCameraChange={setCamera}
        onSelectInteractiveSpot={handleSelectInteractiveSpot}
      />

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
            noticeboardOpen={noticeboardOpen}
            showCreatorCredit={showCreatorCredit}
            onSelectLighting={setLightingMode}
            onToggleFullscreen={handleToggleFullscreen}
            onEnterFocusMode={() => {
              setInfoOpen(false);
              setNoticeboardOpen(false);
              setFocusMode(true);
            }}
            onToggleInfo={() => {
              setNoticeboardOpen(false);
              setInfoOpen((prev) => !prev);
            }}
            onToggleNoticeboard={() => {
              setInfoOpen(false);
              setNoticeboardOpen((prev) => !prev);
            }}
          />

          {infoOpen && (
            <InfoPanel
              lightingMode={lightingMode}
              showCreatorCredit={showCreatorCredit}
              onToggleCreatorCredit={handleToggleCreatorCredit}
              onClose={() => setInfoOpen(false)}
            />
          )}

          {noticeboardOpen && (
            <NoticeboardPanel
              lightingMode={lightingMode}
              message={noticeboardMessage}
              onSaveMessage={handleSaveNoticeboardMessage}
              onResetMessage={handleResetNoticeboardMessage}
              onClose={() => setNoticeboardOpen(false)}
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
