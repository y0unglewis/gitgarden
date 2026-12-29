"use client";

import { SITE_CONFIG } from "@/config/site";
import type { LightingMode } from "@/engine/scene-types";

interface TopHudProps {
  lightingMode: LightingMode;
  isFullscreen: boolean;
  fullscreenNotice: string | null;
  infoOpen: boolean;
  noticeboardOpen: boolean;
  showCreatorCredit: boolean;
  onSelectLighting: (mode: LightingMode) => void;
  onToggleFullscreen: () => void;
  onEnterFocusMode: () => void;
  onToggleInfo: () => void;
  onToggleNoticeboard: () => void;
}

export function TopHud({
  lightingMode,
  isFullscreen,
  fullscreenNotice,
  infoOpen,
  noticeboardOpen,
  showCreatorCredit,
  onSelectLighting,
  onToggleFullscreen,
  onEnterFocusMode,
  onToggleInfo,
  onToggleNoticeboard,
}: TopHudProps) {
  const isNight = lightingMode === "night";
  const surface = isNight ? "hud-night" : "hud-day";
  const btnIdle = isNight
    ? "border-[#3c4a66] bg-[#1e2638]/70 text-[#d9d0c0] hover:bg-[#2a344c]"
    : "border-[#c4ab8a] bg-[#fbf5e9]/80 text-[#3c2c20] hover:bg-[#efe3cd]";
  const btnActive = isNight
    ? "border-[#e0a848] bg-[#e0a848]/20 text-[#ffe1a0]"
    : "border-[#9f3822] bg-[#b4462c] text-[#fbf5ea]";

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-2.5 sm:p-4">
      {/* Top Left: Compact GitHem Branding + Optional Vintage Creator Credit Plaque */}
      <div className="pointer-events-auto flex flex-col gap-1.5">
        <div
          data-testid="top-brand-hud"
          className={`flex items-center gap-2 rounded-sm border px-3 py-1.5 ${surface}`}
        >
          <div className="leading-none">
            <h1 className="font-serif text-lg font-semibold tracking-tight sm:text-xl">
              Git<span className={isNight ? "text-[#e8b863]" : "text-[#b4462c]"}>Hem</span>
            </h1>
            <p className={`hidden font-serif text-[11px] italic sm:block ${isNight ? "text-[#b7afa1]" : "text-[#6a5545]"}`}>
              {SITE_CONFIG.vietnameseTagline}
            </p>
          </div>
          <span
            data-testid="demo-data-badge"
            className={`rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.1em] ${
              isNight
                ? "border-[#e0a848]/50 bg-[#e0a848]/15 text-[#ffd98a]"
                : "border-[#b4462c]/45 bg-[#b4462c]/10 text-[#8c331e]"
            }`}
          >
            Demo Data
          </span>
        </div>

        {/* Independent vintage pixel-styled creator credit plaque (hidden when disabled or in Focus Mode) */}
        {showCreatorCredit && (
          <div
            data-testid="creator-credit"
            className={`w-fit rounded-[2px] border-2 px-2 py-0.5 font-mono text-[10px] leading-tight shadow-sm ${
              isNight
                ? "border-[#73512f] bg-[#1b2232]/90 text-[#e8dcc7]"
                : "border-[#734b2e] bg-[#f5e7c9]/95 text-[#36251c]"
            }`}
          >
            <span className="font-semibold tracking-wide">{SITE_CONFIG.brandName}</span>
            <span className="mx-1.5 opacity-50">-</span>
            <span className="opacity-85">Crafted by </span>
            <a
              href={SITE_CONFIG.creatorGithubUrl}
              target="_blank"
              rel="noreferrer"
              data-testid="creator-credit-link"
              className={`font-semibold underline underline-offset-2 transition-colors ${
                isNight
                  ? "text-[#ffd98a] hover:text-[#fff3cc]"
                  : "text-[#8c331e] hover:text-[#b4462c]"
              }`}
            >
              {SITE_CONFIG.creatorName}
            </a>
          </div>
        )}
      </div>

      {/* Top Right: Compact Lighting, Board, Focus, Fullscreen, and Info Controls */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5">
        <div className={`flex flex-wrap items-center gap-1 rounded-sm border p-1 ${surface}`}>
          <div
            role="group"
            aria-label="Lighting mode"
            className="inline-flex overflow-hidden rounded-sm border border-current/15"
          >
            <button
              type="button"
              aria-pressed={lightingMode === "day"}
              data-testid="lighting-btn-day"
              onClick={() => onSelectLighting("day")}
              className={`min-h-[36px] sm:min-h-[28px] px-2.5 py-1 text-[11px] font-medium transition-colors ${
                lightingMode === "day"
                  ? "bg-[#c58f32] text-[#241b15]"
                  : isNight
                    ? "text-[#a99f91] hover:text-[#ece4d5]"
                    : "text-[#5b4a3d]"
              }`}
            >
              Day
            </button>
            <button
              type="button"
              aria-pressed={lightingMode === "night"}
              data-testid="lighting-btn-night"
              onClick={() => onSelectLighting("night")}
              className={`min-h-[36px] sm:min-h-[28px] px-2.5 py-1 text-[11px] font-medium transition-colors ${
                lightingMode === "night"
                  ? "bg-[#314873] text-[#f5ecd9]"
                  : "text-[#45352a] hover:bg-[#e6d6bc]"
              }`}
            >
              Night
            </button>
          </div>

          <button
            type="button"
            data-testid="noticeboard-btn"
            aria-expanded={noticeboardOpen}
            onClick={onToggleNoticeboard}
            title="Open neighborhood noticeboard"
            className={`min-h-[36px] sm:min-h-[28px] rounded-sm border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              noticeboardOpen ? btnActive : btnIdle
            }`}
          >
            Board
          </button>

          <button
            type="button"
            data-testid="focus-mode-btn"
            onClick={onEnterFocusMode}
            title="Hide interface controls (F)"
            className={`min-h-[36px] sm:min-h-[28px] rounded-sm border px-2.5 py-1 text-[11px] font-medium transition-colors ${btnIdle}`}
          >
            Focus
          </button>

          <button
            type="button"
            data-testid="fullscreen-btn"
            aria-pressed={isFullscreen}
            onClick={onToggleFullscreen}
            title="Toggle browser fullscreen"
            className={`min-h-[36px] sm:min-h-[28px] rounded-sm border px-2.5 py-1 text-[11px] font-medium transition-colors ${btnIdle}`}
          >
            {isFullscreen ? "Exit FS" : "Fullscreen"}
          </button>

          <button
            type="button"
            data-testid="info-panel-btn"
            aria-expanded={infoOpen}
            onClick={onToggleInfo}
            title="About & Settings"
            className={`min-h-[36px] sm:min-h-[28px] rounded-sm border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              infoOpen ? btnActive : btnIdle
            }`}
          >
            Info
          </button>
        </div>

        {fullscreenNotice && (
          <div
            role="status"
            data-testid="fullscreen-notice"
            className={`rounded-sm border px-2.5 py-1 text-[10px] font-medium ${surface}`}
          >
            {fullscreenNotice}
          </div>
        )}
      </div>
    </div>
  );
}
