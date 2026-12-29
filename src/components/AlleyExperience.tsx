"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SITE_CONFIG } from "@/config/site";
import {
  DEFAULT_FIXTURE_ID,
  DEMO_FIXTURE_MAP,
  type DemoFixtureId,
} from "@/domain/activity/fixtures";
import type { ActivityProfile } from "@/domain/activity/schema";
import { mapGitHubProfileToActivity } from "@/domain/github/normalize";
import { GitHubApiResponseSchema } from "@/domain/github/types";
import { validateGitHubUsername } from "@/domain/github/username";
import {
  FOCUS_PRESETS,
  parsePreviewParams,
  type FocusPresetId,
  type HdFocusPresetId,
} from "@/domain/preview-params";
import {
  computeMsUntilNextHourBoundary,
  getLocalTimeSnapshot,
  loadStoredTimeZone,
  saveStoredTimeZone,
  type LocalTimeSnapshot,
} from "@/domain/time/local-time";
import { buildAlleyScene } from "@/engine/alley-engine";
import type { InteractiveSpot } from "@/engine/scene-types";
import { SCENE_HEIGHT, SCENE_WIDTH } from "@/engine/tilemap";
import { HD_WORLD_HEIGHT, HD_WORLD_WIDTH } from "@/hd/hd-registry";
import type { HdTimeTransitionReason } from "@/hd/hd-residents";
import { buildHdCafeScene, HD_LANDMARK_PRESETS } from "@/hd/hd-scene";
import {
  clampCamera,
  createDefaultCamera,
  createFitCamera,
  stepZoomCamera,
  type CameraState,
} from "@/renderer/camera";
import { AlleyViewport } from "./AlleyViewport";
import { BottomHud } from "./BottomHud";
import { HdAlleyViewport } from "./HdAlleyViewport";
import { InfoPanel } from "./InfoPanel";
import { NoticeboardPanel } from "./NoticeboardPanel";
import { TopHud, type GitHubStatusBanner } from "./TopHud";

/** Deterministic SSR-safe initial snapshot so static export never hits hydration mismatch */
const SSR_DEFAULT_TIME: LocalTimeSnapshot = getLocalTimeSnapshot(
  new Date("2026-05-10T12:00:00Z"),
  "UTC",
);

export function AlleyExperience() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const pinnedTimeRef = useRef<Date | null>(null);
  const timeZonePrefRef = useRef<string | null>(null);
  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightUserRef = useRef<string | null>(null);
  const lastSubmittedUserRef = useRef<string | null>(null);
  const liveActivityRef = useRef<ActivityProfile | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  const [fixtureId, setFixtureId] = useState<DemoFixtureId>(DEFAULT_FIXTURE_ID);
  const [artMode, setArtMode] = useState<"legacy" | "hd">("hd");
  const artModeRef = useRef<"legacy" | "hd">("hd");
  const [paramsHydrated, setParamsHydrated] = useState(false);
  const [liveActivity, setLiveActivity] = useState<ActivityProfile | null>(null);
  const [usernameInput, setUsernameInput] = useState("");
  const [githubLoading, setGithubLoading] = useState(false);
  const [githubStatus, setGithubStatus] = useState<GitHubStatusBanner | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);

  const [preferredTimeZone, setPreferredTimeZone] = useState<string | null>(null);
  const [timeState, setTimeState] = useState<LocalTimeSnapshot>(SSR_DEFAULT_TIME);
  const [timeTransitionReason, setTimeTransitionReason] =
    useState<HdTimeTransitionReason>("initial_load");
  const [focusMode, setFocusMode] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [fixturesOpen, setFixturesOpen] = useState(false);
  const [spotsOpen, setSpotsOpen] = useState(false);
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
  const pendingFocusRef = useRef<FocusPresetId | null>(null);
  const pendingHdFocusRef = useRef<HdFocusPresetId | null>(null);
  const [camera, setCamera] = useState<CameraState>(() =>
    createDefaultCamera(1366, 768, HD_WORLD_WIDTH, HD_WORLD_HEIGHT),
  );

  const worldW = artMode === "hd" ? HD_WORLD_WIDTH : SCENE_WIDTH;
  const worldH = artMode === "hd" ? HD_WORLD_HEIGHT : SCENE_HEIGHT;
  const lightingMode = timeState.lightingPeriod;
  timeZonePrefRef.current = preferredTimeZone;
  liveActivityRef.current = liveActivity;
  artModeRef.current = artMode;

  const updateUrlUser = useCallback((canonicalUsername: string | null, pushHistory: boolean) => {
    try {
      const url = new URL(window.location.href);
      if (canonicalUsername) {
        url.searchParams.set("user", canonicalUsername);
        url.searchParams.delete("fixture");
      } else {
        url.searchParams.delete("user");
      }
      const nextHref = url.pathname + url.search + url.hash;
      if (pushHistory) {
        window.history.pushState({ user: canonicalUsername }, "", nextHref);
      } else {
        window.history.replaceState({ user: canonicalUsername }, "", nextHref);
      }
    } catch {
      // Ignore history API errors in restricted contexts
    }
  }, []);

  const loadGitHubUser = useCallback(
    async (
      rawUsername: string,
      options: { pushHistory?: boolean; isRefresh?: boolean; allowDuplicate?: boolean } = {},
    ) => {
      const { pushHistory = true, isRefresh = false, allowDuplicate = false } = options;
      const check = validateGitHubUsername(rawUsername);
      if (!check.valid) {
        setGithubStatus({ kind: "error", message: check.reason, retryable: false });
        return;
      }

      if (!allowDuplicate && inFlightUserRef.current === check.normalized) {
        return;
      }

      lastSubmittedUserRef.current = check.trimmed;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      inFlightUserRef.current = check.normalized;
      const reqId = ++requestSeqRef.current;

      setShareNotice(null);
      setGithubLoading(true);
      setGithubStatus({ kind: "loading", message: `Loading @${check.trimmed}...` });

      try {
        const res = await fetch(
          `/api/github/contributions?username=${encodeURIComponent(check.normalized)}`,
          { signal: controller.signal },
        );

        let rawJson: unknown;
        try {
          rawJson = await res.json();
        } catch {
          if (reqId !== requestSeqRef.current) return;
          const prev = liveActivityRef.current;
          if (isRefresh && prev && prev.username.toLowerCase() === check.normalized) {
            setLiveActivity({ ...prev, stale: true });
            setGithubStatus({
              kind: "stale",
              message: "Could not refresh GitHub data. Showing cached neighborhood.",
            });
          } else {
            setGithubStatus({
              kind: "error",
              message: "Received an unexpected response from the GitHub API service.",
              retryable: true,
            });
          }
          return;
        }

        if (reqId !== requestSeqRef.current) return;

        const parsed = GitHubApiResponseSchema.safeParse(rawJson);
        if (!parsed.success) {
          setGithubStatus({
            kind: "error",
            message: "Received malformed contribution data. Please try again.",
            retryable: true,
          });
          return;
        }

        if (parsed.data.status === "ok") {
          const activity = mapGitHubProfileToActivity(parsed.data.profile);
          setLiveActivity(activity);
          setUsernameInput(parsed.data.profile.username);
          setFixturesOpen(false);
          updateUrlUser(parsed.data.profile.username, pushHistory);

          if (parsed.data.profile.stale) {
            setGithubStatus({
              kind: "stale",
              message: `Showing recent cached data for @${parsed.data.profile.username} (GitHub temporarily unavailable).`,
            });
          } else if (parsed.data.profile.isEmptyHistory) {
            setGithubStatus({
              kind: "info",
              message: `@${parsed.data.profile.username} has no public contributions recorded in this period.`,
            });
          } else {
            setGithubStatus(null);
          }
          return;
        }

        // Handle explicit API error responses without fabricating zero/demo data
        const prev = liveActivityRef.current;
        if (isRefresh && prev && prev.username.toLowerCase() === check.normalized) {
          setLiveActivity({ ...prev, stale: true });
          setGithubStatus({
            kind: "stale",
            message: `${parsed.data.error} Showing last loaded data.`,
          });
        } else {
          setGithubStatus({
            kind: "error",
            message: parsed.data.error,
            retryable: parsed.data.status !== "invalid_username",
          });
        }
      } catch (err) {
        if (reqId !== requestSeqRef.current) return;
        if (err instanceof Error && err.name === "AbortError") return;

        const prev = liveActivityRef.current;
        if (isRefresh && prev && prev.username.toLowerCase() === check.normalized) {
          setLiveActivity({ ...prev, stale: true });
          setGithubStatus({
            kind: "stale",
            message: "Network issue while refreshing. Showing last loaded data.",
          });
        } else {
          setGithubStatus({
            kind: "error",
            message: "Network error while contacting GitHem API. Please try again.",
            retryable: true,
          });
        }
      } finally {
        if (reqId === requestSeqRef.current) {
          inFlightUserRef.current = null;
          setGithubLoading(false);
        }
      }
    },
    [updateUrlUser],
  );

  const handleReturnToDemo = useCallback(
    (pushHistory = true) => {
      abortRef.current?.abort();
      inFlightUserRef.current = null;
      requestSeqRef.current++;
      setGithubLoading(false);
      setLiveActivity(null);
      setUsernameInput("");
      setGithubStatus(null);
      setShareNotice(null);
      updateUrlUser(null, pushHistory);
    },
    [updateUrlUser],
  );

  const handleShareLink = useCallback(async () => {
    const active = liveActivityRef.current;
    if (!active) return;
    const legacySuffix = artModeRef.current === "legacy" ? "&art=legacy" : "";
    const shareUrl = `${window.location.origin}${window.location.pathname}?user=${encodeURIComponent(active.username)}${legacySuffix}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareNotice(`Copied link for @${active.username}`);
    } catch {
      setShareNotice(`Share link: ?user=${active.username}`);
    }
    if (shareTimerRef.current !== null) {
      window.clearTimeout(shareTimerRef.current);
    }
    shareTimerRef.current = window.setTimeout(() => {
      setShareNotice(null);
      shareTimerRef.current = null;
    }, 2400);
  }, []);

  // Hydrate persisted preferences, timezone, safe preview params, and optional ?user= deep link
  useEffect(() => {
    try {
      const preview = parsePreviewParams(window.location.search);
      artModeRef.current = preview.artMode;
      setArtMode(preview.artMode);
      const rect = rootRef.current?.getBoundingClientRect();
      const initW = rect && rect.width > 0 ? Math.round(rect.width) : viewport.width;
      const initH = rect && rect.height > 0 ? Math.round(rect.height) : viewport.height;

      if (preview.artMode === "hd") {
        if (preview.hdFocusPreset && Object.prototype.hasOwnProperty.call(HD_LANDMARK_PRESETS, preview.hdFocusPreset)) {
          pendingHdFocusRef.current = preview.hdFocusPreset;
          const preset = HD_LANDMARK_PRESETS[preview.hdFocusPreset];
          setCamera(
            clampCamera(
              { centerX: preset.centerX, centerY: preset.centerY, zoom: preset.zoom, isFitMode: false },
              initW,
              initH,
              HD_WORLD_WIDTH,
              HD_WORLD_HEIGHT,
            ),
          );
        } else {
          setCamera(createDefaultCamera(initW, initH, HD_WORLD_WIDTH, HD_WORLD_HEIGHT));
        }
      } else if (preview.focusPreset) {
        pendingFocusRef.current = preview.focusPreset;
        const preset = FOCUS_PRESETS[preview.focusPreset];
        setCamera(
          clampCamera(
            { ...preset, isFitMode: false },
            initW,
            initH,
            SCENE_WIDTH,
            SCENE_HEIGHT,
          ),
        );
      } else {
        setCamera(createDefaultCamera(initW, initH, SCENE_WIDTH, SCENE_HEIGHT));
      }
      if (preview.freezeClock) {
        setFreezeClock(true);
      }
      if (preview.fixtureId) {
        setFixtureId(preview.fixtureId);
      }
      if (preview.pinnedTime) {
        pinnedTimeRef.current = preview.pinnedTime;
      }

      const storedTz = loadStoredTimeZone(SITE_CONFIG.storageKeys.timezone);
      const initialTz = preview.timeZoneOverride ?? storedTz;
      timeZonePrefRef.current = initialTz;
      setPreferredTimeZone(initialTz);

      const now = preview.pinnedTime ?? new Date();
      setTimeTransitionReason("initial_load");
      setTimeState(getLocalTimeSnapshot(now, initialTz));

      const storedCredit = window.localStorage.getItem(SITE_CONFIG.storageKeys.showCreatorCredit);
      if (storedCredit === "false") setShowCreatorCredit(false);
      else if (storedCredit === "true") setShowCreatorCredit(true);

      const storedNote = window.localStorage.getItem(SITE_CONFIG.storageKeys.noticeboardNote);
      if (storedNote && storedNote.trim().length > 0) {
        setNoticeboardMessage(storedNote.trim().slice(0, 180));
      }

      if (preview.githubUser) {
        setUsernameInput(preview.githubUser);
        void loadGitHubUser(preview.githubUser, { pushHistory: false });
      } else if (preview.invalidGithubUser) {
        setGithubStatus({ kind: "error", message: preview.invalidGithubUser, retryable: false });
      }
    } catch {
      setTimeState(getLocalTimeSnapshot(new Date(), null));
    } finally {
      setParamsHydrated(true);
    }

    return () => {
      abortRef.current?.abort();
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
    };
    // Run strictly once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Support browser back/forward navigation across ?user= profiles and demo mode
  useEffect(() => {
    const onPopState = () => {
      const preview = parsePreviewParams(window.location.search);
      if (preview.githubUser) {
        setUsernameInput(preview.githubUser);
        void loadGitHubUser(preview.githubUser, { pushHistory: false, allowDuplicate: true });
      } else {
        handleReturnToDemo(false);
        if (preview.invalidGithubUser) {
          setGithubStatus({ kind: "error", message: preview.invalidGithubUser });
        }
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [handleReturnToDemo, loadGitHubUser]);

  // Schedule automatic lighting updates strictly at the next local-hour boundary (no polling).
  // Also recalculate when returning to a visible tab or refocusing the window.
  useEffect(() => {
    let timerId: number | null = null;
    let disposed = false;

    const clearTimer = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };

    const refreshAndSchedule = (reason: HdTimeTransitionReason) => {
      if (disposed) return;
      clearTimer();

      const activeTz = timeZonePrefRef.current;
      const now = pinnedTimeRef.current ?? new Date();
      const next = getLocalTimeSnapshot(now, activeTz);
      setTimeTransitionReason(reason);
      setTimeState((prev) =>
        prev.isoDate === next.isoDate &&
        prev.hour === next.hour &&
        prev.timeZone === next.timeZone &&
        prev.lightingPeriod === next.lightingPeriod &&
        prev.source === next.source
          ? prev
          : next,
      );

      if (pinnedTimeRef.current !== null) {
        return;
      }
      const delayMs = computeMsUntilNextHourBoundary(now, activeTz);
      timerId = window.setTimeout(() => refreshAndSchedule("hourly_tick"), delayMs);
    };

    const bootstrapId = window.setTimeout(() => refreshAndSchedule("initial_load"), 0);

    const onVisibility = () => {
      if (!document.hidden) {
        refreshAndSchedule("visibility_resume");
      }
    };
    const onFocus = () => {
      refreshAndSchedule("visibility_resume");
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);

    return () => {
      disposed = true;
      window.clearTimeout(bootstrapId);
      clearTimer();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
    };
  }, [preferredTimeZone]);

  const handleSelectTimeZone = useCallback((nextTz: string | null) => {
    const cleaned = nextTz && nextTz !== "device" ? nextTz : null;
    timeZonePrefRef.current = cleaned;
    setPreferredTimeZone(cleaned);
    saveStoredTimeZone(SITE_CONFIG.storageKeys.timezone, cleaned);
    const now = pinnedTimeRef.current ?? new Date();
    setTimeTransitionReason("timezone_change");
    setTimeState(getLocalTimeSnapshot(now, cleaned));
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
            worldW,
            worldH,
          ),
        );
      },
      setFreezeClock: (frozen) => setFreezeClock(frozen),
      getCamera: () => camera,
    };
    return () => {
      delete win.__GITHEM_DEBUG__;
    };
  }, [camera, viewport, worldW, worldH]);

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

  const activity = liveActivity ?? DEMO_FIXTURE_MAP[fixtureId];
  // Derive daily scene seed strictly from the selected timezone's local calendar date (never hour)
  const scene = useMemo(
    () =>
      artMode === "legacy"
        ? buildAlleyScene(activity, {
            lightingMode,
            calendarDate: timeState.isoDate,
          })
        : null,
    [artMode, activity, lightingMode, timeState.isoDate],
  );
  const hdScene = useMemo(
    () =>
      artMode === "hd"
        ? buildHdCafeScene(activity, {
            lightingMode,
            calendarDate: timeState.isoDate,
          })
        : null,
    [artMode, activity, lightingMode, timeState.isoDate],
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
        } else if (focusMode) {
          setFocusMode(false);
        } else if (infoOpen) {
          setInfoOpen(false);
        } else if (spotsOpen || fixturesOpen || summaryOpen) {
          setSpotsOpen(false);
          setFixturesOpen(false);
          setSummaryOpen(false);
        }
        return;
      }

      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "f" || e.key === "F") {
        setFocusMode((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [focusMode, infoOpen, noticeboardOpen, spotsOpen, fixturesOpen, summaryOpen]);

  const handleViewportResize = useCallback((width: number, height: number) => {
    setViewport({ width, height });
    const wW = artModeRef.current === "hd" ? HD_WORLD_WIDTH : SCENE_WIDTH;
    const wH = artModeRef.current === "hd" ? HD_WORLD_HEIGHT : SCENE_HEIGHT;
    setCamera((prev) => {
      if (!hasInitializedCamera.current) {
        hasInitializedCamera.current = true;
        const hdKey = pendingHdFocusRef.current;
        if (hdKey && artModeRef.current === "hd" && Object.prototype.hasOwnProperty.call(HD_LANDMARK_PRESETS, hdKey)) {
          const p = HD_LANDMARK_PRESETS[hdKey];
          return clampCamera(
            { centerX: p.centerX, centerY: p.centerY, zoom: p.zoom, isFitMode: false },
            width,
            height,
            wW,
            wH,
          );
        }
        const focusKey = pendingFocusRef.current;
        if (focusKey && artModeRef.current === "legacy" && Object.prototype.hasOwnProperty.call(FOCUS_PRESETS, focusKey)) {
          return clampCamera(
            { ...FOCUS_PRESETS[focusKey], isFitMode: false },
            width,
            height,
            wW,
            wH,
          );
        }
        return createDefaultCamera(width, height, wW, wH);
      }
      return clampCamera(prev, width, height, wW, wH);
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
      stepZoomCamera(prev, "in", viewport.width, viewport.height, worldW, worldH),
    );
  }, [viewport, worldW, worldH]);

  const handleZoomOut = useCallback(() => {
    setCamera((prev) =>
      stepZoomCamera(prev, "out", viewport.width, viewport.height, worldW, worldH),
    );
  }, [viewport, worldW, worldH]);

  const handleFit = useCallback(() => {
    setCamera(createFitCamera(viewport.width, viewport.height, worldW, worldH));
  }, [viewport, worldW, worldH]);

  const handleReset = useCallback(() => {
    setCamera(createDefaultCamera(viewport.width, viewport.height, worldW, worldH));
  }, [viewport, worldW, worldH]);

  const handleJumpToLandmark = useCallback(
    (id: HdFocusPresetId) => {
      if (artModeRef.current !== "hd") return;
      const preset = HD_LANDMARK_PRESETS[id];
      setCamera(
        clampCamera(
          { centerX: preset.centerX, centerY: preset.centerY, zoom: preset.zoom, isFitMode: false },
          viewport.width,
          viewport.height,
          HD_WORLD_WIDTH,
          HD_WORLD_HEIGHT,
        ),
      );
    },
    [viewport],
  );

  const handleSelectInteractiveSpot = useCallback((spotId: InteractiveSpot["id"]) => {
    if (spotId === "noticeboard") {
      setInfoOpen(false);
      setNoticeboardOpen(true);
    }
  }, []);

  const isDark = lightingMode === "night" || lightingMode === "dusk";

  return (
    <main
      ref={rootRef}
      data-testid="alley-experience"
      data-focus-mode={focusMode ? "true" : "false"}
      data-mode={liveActivity ? "live" : "demo"}
      data-active-user={liveActivity?.username ?? ""}
      data-timezone={timeState.timeZone}
      data-local-date={timeState.isoDate}
      data-lighting={lightingMode}
      data-art-mode={artMode}
      data-scene-seed={String(hdScene ? hdScene.seed : (scene?.seed ?? 0))}
      className="relative h-[100dvh] w-screen overflow-hidden"
    >
      {!paramsHydrated ? (
        <div className="h-full w-full bg-[#1a2233]" aria-hidden="true" />
      ) : hdScene ? (
        <HdAlleyViewport
          scene={hdScene}
          fixtureId={liveActivity ? `github:${liveActivity.username}` : fixtureId}
          localDate={timeState.isoDate}
          localHour={timeState.hour}
          timeZone={timeState.timeZone}
          timeTransitionReason={timeTransitionReason}
          camera={camera}
          viewportW={viewport.width}
          viewportH={viewport.height}
          freezeClock={freezeClock}
          onViewportResize={handleViewportResize}
          onCameraChange={setCamera}
          onSelectInteractiveSpot={handleSelectInteractiveSpot}
        />
      ) : scene ? (
        <AlleyViewport
          scene={scene}
          fixtureId={liveActivity ? `github:${liveActivity.username}` : fixtureId}
          camera={camera}
          viewportW={viewport.width}
          viewportH={viewport.height}
          freezeClock={freezeClock}
          onViewportResize={handleViewportResize}
          onCameraChange={setCamera}
          onSelectInteractiveSpot={handleSelectInteractiveSpot}
        />
      ) : null}

      {focusMode ? (
        <button
          type="button"
          data-testid="exit-focus-btn"
          onClick={() => setFocusMode(false)}
          className={`fixed right-3 top-3 z-30 rounded-sm border px-3 py-1.5 text-xs font-medium opacity-80 hover:opacity-100 transition-opacity ${
            isDark ? "hud-night" : "hud-day"
          }`}
        >
          Exit Focus
        </button>
      ) : (
        <>
          <TopHud
            lightingMode={lightingMode}
            timeState={timeState}
            isDemoData={!liveActivity}
            artMode={artMode}
            activeUsername={liveActivity?.username ?? null}
            isStaleData={Boolean(liveActivity?.stale)}
            usernameInput={usernameInput}
            githubLoading={githubLoading}
            githubStatus={githubStatus}
            shareNotice={shareNotice}
            isFullscreen={isFullscreen}
            fullscreenNotice={fullscreenNotice}
            infoOpen={infoOpen}
            noticeboardOpen={noticeboardOpen}
            showCreatorCredit={showCreatorCredit}
            onUsernameInputChange={setUsernameInput}
            onSubmitUsername={(raw) => {
              void loadGitHubUser(raw, { pushHistory: true });
            }}
            onReturnToDemo={() => handleReturnToDemo(true)}
            onShareLink={() => {
              void handleShareLink();
            }}
            onRetryGitHub={() => {
              const target = lastSubmittedUserRef.current;
              if (target) {
                void loadGitHubUser(target, { pushHistory: false, allowDuplicate: true });
              }
            }}
            onDismissStatus={() => {
              setGithubStatus(null);
              setShareNotice(null);
            }}
            onToggleFullscreen={handleToggleFullscreen}
            onEnterFocusMode={() => {
              setInfoOpen(false);
              setNoticeboardOpen(false);
              setSpotsOpen(false);
              setFixturesOpen(false);
              setSummaryOpen(false);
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
              artMode={artMode}
              timeState={timeState}
              preferredTimeZone={preferredTimeZone}
              showCreatorCredit={showCreatorCredit}
              onSelectTimeZone={handleSelectTimeZone}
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
            moodVietnamese={hdScene ? hdScene.moodVietnamese : (scene?.moodVietnamese ?? "")}
            fixtureId={fixtureId}
            lightingMode={lightingMode}
            camera={camera}
            summaryOpen={summaryOpen}
            fixturesOpen={fixturesOpen}
            spotsOpen={spotsOpen}
            githubLoading={githubLoading}
            onToggleSummary={() => setSummaryOpen((prev) => !prev)}
            onToggleFixtures={() => setFixturesOpen((prev) => !prev)}
            onToggleSpots={() => setSpotsOpen((prev) => !prev)}
            onSelectFixture={setFixtureId}
            onRefreshGitHub={
              liveActivity
                ? () => {
                    void loadGitHubUser(liveActivity.username, {
                      pushHistory: false,
                      isRefresh: true,
                      allowDuplicate: true,
                    });
                  }
                : undefined
            }
            onReturnToDemo={liveActivity ? () => handleReturnToDemo(true) : undefined}
            artMode={artMode}
            onJumpToLandmark={artMode === "hd" ? handleJumpToLandmark : undefined}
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
