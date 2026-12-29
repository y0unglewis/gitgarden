"use client";

import type { DemoFixtureId } from "@/domain/activity/fixtures";
import { DEMO_FIXTURES } from "@/domain/activity/fixtures";
import type { ActivityProfile } from "@/domain/activity/schema";
import type { HdFocusPresetId } from "@/domain/preview-params";
import type { LightingMode } from "@/engine/scene-types";
import { HD_LANDMARK_PRESETS } from "@/hd/hd-scene";
import type { CameraState } from "@/renderer/camera";

interface BottomHudProps {
  activity: ActivityProfile;
  moodVietnamese: string;
  fixtureId: DemoFixtureId;
  lightingMode: LightingMode;
  camera: CameraState;
  summaryOpen: boolean;
  fixturesOpen: boolean;
  spotsOpen: boolean;
  githubLoading?: boolean;
  artMode: "hd" | "legacy";
  onJumpToLandmark?: (id: HdFocusPresetId) => void;
  onToggleSummary: () => void;
  onToggleFixtures: () => void;
  onToggleSpots: () => void;
  onSelectFixture: (id: DemoFixtureId) => void;
  onRefreshGitHub?: () => void;
  onReturnToDemo?: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onReset: () => void;
}

export function BottomHud({
  activity,
  moodVietnamese,
  fixtureId,
  lightingMode,
  camera,
  summaryOpen,
  fixturesOpen,
  spotsOpen,
  githubLoading = false,
  artMode,
  onJumpToLandmark,
  onToggleSummary,
  onToggleFixtures,
  onToggleSpots,
  onSelectFixture,
  onRefreshGitHub,
  onReturnToDemo,
  onZoomIn,
  onZoomOut,
  onFit,
  onReset,
}: BottomHudProps) {
  const isNight = lightingMode === "night" || lightingMode === "dusk";
  const isUnavailable = activity.availability === "unavailable";
  const isLive = !activity.isDemoData;
  const surface = isNight ? "hud-night" : "hud-day";
  const muted = isNight ? "text-[#a99f91]" : "text-[#635042]";
  const maxDaily = Math.max(1, ...activity.recentDailyContributions.map((d) => d.count));
  const updatedLabel = isLive ? activity.referenceTimestamp.slice(0, 16).replace("T", " ") + " UTC" : null;

  const btnIdle = isNight
    ? "border-[#3c4a66] bg-[#1e2638]/75 text-[#d9d0c0] hover:bg-[#2a344c]"
    : "border-[#c4ab8a] bg-[#fbf5e9]/85 text-[#3c2c20] hover:bg-[#efe3cd]";

  const btnActive = isNight
    ? "border-[#e0a848] bg-[#e0a848]/20 text-[#ffe1a0]"
    : "border-[#9f3822] bg-[#b4462c] text-[#fbf5ea]";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col gap-1.5 p-2 sm:flex-row sm:items-end sm:justify-between sm:p-4">
      {/* Bottom Left: Collapsible Activity Summary + Demo Scenarios (hidden in live mode) */}
      <div className="pointer-events-auto flex max-w-[min(100%,420px)] flex-col gap-1.5">
        {/* Expandable Demo Fixtures Panel (demo mode only) */}
        {!isLive && fixturesOpen && (
          <div
            role="region"
            aria-label="Demo activity scenarios"
            data-testid="fixtures-panel"
            className={`max-h-[calc(100dvh-108px)] overflow-y-auto overscroll-contain rounded-sm border p-2.5 ${surface}`}
          >
            <div className="mb-1.5 flex items-center justify-between">
              <span className={`font-mono text-[10px] uppercase tracking-[0.12em] ${muted}`}>
                Demo Activity Scenarios
              </span>
              <span className={`font-mono text-[9px] uppercase ${muted}`}>Fixture Only</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DEMO_FIXTURES.map((fixture) => {
                const active = fixture.id === fixtureId;
                return (
                  <button
                    key={fixture.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`fixture-btn-${fixture.id}`}
                    onClick={() => onSelectFixture(fixture.id as DemoFixtureId)}
                    className={`min-h-[36px] sm:min-h-[28px] rounded-sm border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active ? btnActive : btnIdle
                    }`}
                  >
                    {fixture.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Expandable Activity Summary Panel */}
        {summaryOpen && (
          <section
            aria-label="Activity summary"
            data-testid="activity-summary"
            className={`max-h-[calc(100dvh-108px)] overflow-y-auto overscroll-contain rounded-sm border p-3 ${surface}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className={`font-mono text-[10px] uppercase tracking-wider ${muted}`}>
                  @{activity.username} -{" "}
                  {isLive
                    ? activity.stale
                      ? "Cached GitHub Data (Stale)"
                      : "Public GitHub Data"
                    : "Demo Data"}
                </p>
                <h2 className="font-serif text-sm font-semibold">{activity.label}</h2>
              </div>
              <span className={`font-serif text-[11px] italic text-right ${muted}`}>
                {moodVietnamese}
              </span>
            </div>

            <dl className="mt-2.5 grid grid-cols-4 gap-2 border-t border-current/15 pt-2">
              <div>
                <dt className={`font-mono text-[9px] uppercase tracking-wide ${muted}`}>
                  {isLive ? "14d Contribs" : "Recent Contributions"}
                </dt>
                <dd
                  data-testid="summary-contribution-count"
                  className="mt-0.5 font-mono text-sm font-semibold"
                >
                  {isUnavailable ? "Unavailable" : activity.recentContributionCount}
                </dd>
              </div>
              {isLive ? (
                <div>
                  <dt className={`font-mono text-[9px] uppercase tracking-wide ${muted}`}>
                    Past Year
                  </dt>
                  <dd
                    data-testid="summary-total-contributions"
                    className="mt-0.5 font-mono text-sm font-semibold"
                  >
                    {activity.totalPeriodContributions ?? "-"}
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className={`font-mono text-[9px] uppercase tracking-wide ${muted}`}>
                  Streak
                </dt>
                <dd
                  data-testid="summary-streak-count"
                  className="mt-0.5 font-mono text-sm font-semibold"
                >
                  {isUnavailable ? "-" : `${activity.currentStreakDays}d`}
                </dd>
              </div>
              <div>
                <dt className={`font-mono text-[9px] uppercase tracking-wide ${muted}`}>
                  Best
                </dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold">
                  {isUnavailable ? "-" : `${activity.longestStreakDays}d`}
                </dd>
              </div>
              {!isLive ? (
                <div>
                  <dt className={`font-mono text-[9px] uppercase tracking-wide ${muted}`}>
                    Data
                  </dt>
                  <dd
                    data-testid="summary-availability"
                    className="mt-0.5 text-xs font-medium capitalize"
                  >
                    {activity.availability}
                  </dd>
                </div>
              ) : null}
            </dl>

            {!isUnavailable && activity.recentDailyContributions.length > 0 && (
              <div
                className="mt-2.5 flex h-6 items-end gap-0.5"
                aria-label="14-day contribution bar chart"
              >
                {activity.recentDailyContributions.map((day) => {
                  const pct = day.count === 0 ? 14 : Math.max(24, Math.round((day.count / maxDaily) * 100));
                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.count} contributions`}
                      className={`flex-1 rounded-[1px] ${
                        day.count === 0
                          ? isNight
                            ? "bg-[#313d56]"
                            : "bg-[#d4c3a7]"
                          : isNight
                            ? "bg-[#e5b567]"
                            : "bg-[#b4462c]"
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  );
                })}
              </div>
            )}

            {isLive && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-current/15 pt-1.5 text-[10px]">
                <span className={`font-mono ${muted}`}>
                  {updatedLabel ? `Updated ${updatedLabel}` : "Public contributions (not commits)"}
                </span>
                <div className="flex items-center gap-1">
                  {onRefreshGitHub && (
                    <button
                      type="button"
                      data-testid="refresh-github-btn"
                      disabled={githubLoading}
                      onClick={onRefreshGitHub}
                      className={`min-h-[26px] rounded-sm border px-2 py-0.5 font-mono text-[10px] font-medium disabled:opacity-60 ${btnIdle}`}
                    >
                      {githubLoading ? "..." : "Refresh"}
                    </button>
                  )}
                  {onReturnToDemo && (
                    <button
                      type="button"
                      onClick={onReturnToDemo}
                      className={`min-h-[26px] rounded-sm border px-2 py-0.5 font-mono text-[10px] font-medium ${btnIdle}`}
                    >
                      Demo
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Always-Visible Compact Bottom-Left Dock */}
        <div className={`flex w-fit items-center gap-1 rounded-sm border p-1 ${surface}`}>
          <button
            type="button"
            data-testid="toggle-summary-btn"
            aria-expanded={summaryOpen}
            onClick={onToggleSummary}
            className={`min-h-[36px] sm:min-h-[28px] rounded-sm border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              summaryOpen ? btnActive : btnIdle
            }`}
          >
            {activity.shortLabel}
          </button>
          {!isLive && (
            <button
              type="button"
              data-testid="toggle-fixtures-btn"
              aria-expanded={fixturesOpen}
              onClick={onToggleFixtures}
              className={`min-h-[36px] sm:min-h-[28px] rounded-sm border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                fixturesOpen ? btnActive : btnIdle
              }`}
            >
              Scenarios
            </button>
          )}
        </div>
      </div>

      {/* Bottom Right: Compact Touch-Friendly Camera Controls + optional HD Landmark Jumps */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5 self-end">
        {artMode === "hd" && spotsOpen && onJumpToLandmark && (
          <div
            role="region"
            aria-label="HD landmark jump menu"
            data-testid="hd-spots-panel"
            className={`flex max-h-[calc(100dvh-108px)] max-w-[min(100vw-20px,360px)] flex-wrap justify-end gap-1 overflow-y-auto overscroll-contain rounded-sm border p-1.5 ${surface}`}
          >
            {(Object.keys(HD_LANDMARK_PRESETS) as HdFocusPresetId[]).map((id) => (
              <button
                key={id}
                type="button"
                data-testid={`hd-spot-${id}`}
                onClick={() => onJumpToLandmark(id)}
                className={`min-h-[30px] sm:min-h-[26px] rounded-sm border px-2 py-0.5 text-[11px] font-medium transition-colors ${btnIdle}`}
              >
                {HD_LANDMARK_PRESETS[id].label}
              </button>
            ))}
          </div>
        )}
        <div
          role="group"
          aria-label="Camera controls"
          data-testid="camera-controls"
          className={`flex w-fit items-center gap-1 rounded-sm border p-1 ${surface}`}
        >
          {artMode === "hd" && onJumpToLandmark && (
            <button
              type="button"
              data-testid="hd-spots-toggle"
              aria-expanded={spotsOpen}
              onClick={onToggleSpots}
              className={`h-9 sm:h-7 rounded-sm border px-2 text-[11px] font-medium transition-colors ${
                spotsOpen ? btnActive : btnIdle
              }`}
            >
              Spots
            </button>
          )}
          <button
          type="button"
          data-testid="camera-zoom-out"
          aria-label="Zoom out"
          onClick={onZoomOut}
          className={`h-9 w-9 sm:h-7 sm:w-7 rounded-sm border font-mono text-sm font-medium transition-colors ${btnIdle}`}
        >
          -
        </button>
        <span
          data-testid="camera-zoom-label"
          className="min-w-[42px] text-center font-mono text-[11px] font-medium"
        >
          {camera.zoom.toFixed(1)}x
        </span>
        <button
          type="button"
          data-testid="camera-zoom-in"
          aria-label="Zoom in"
          onClick={onZoomIn}
          className={`h-9 w-9 sm:h-7 sm:w-7 rounded-sm border font-mono text-sm font-medium transition-colors ${btnIdle}`}
        >
          +
        </button>
        <button
          type="button"
          data-testid="camera-fit"
          onClick={onFit}
          className={`h-9 sm:h-7 rounded-sm border px-2.5 text-[11px] font-medium transition-colors ${
            camera.isFitMode ? btnActive : btnIdle
          }`}
        >
          Fit
        </button>
        <button
          type="button"
          data-testid="camera-reset"
          onClick={onReset}
          className={`h-9 sm:h-7 rounded-sm border px-2.5 text-[11px] font-medium transition-colors ${btnIdle}`}
        >
          Reset
        </button>
        </div>
      </div>
    </div>
  );
}
