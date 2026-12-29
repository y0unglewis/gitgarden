"use client";

import { SITE_CONFIG } from "@/config/site";
import { formatHourlyAtmosphereLabel, type LocalTimeSnapshot } from "@/domain/time/local-time";
import type { LightingMode } from "@/engine/scene-types";

export interface GitHubStatusBanner {
  kind: "loading" | "error" | "stale" | "info";
  message: string;
  retryable?: boolean;
}

interface TopHudProps {
  lightingMode: LightingMode;
  timeState: LocalTimeSnapshot;
  isDemoData: boolean;
  artMode: "hd" | "legacy";
  activeUsername: string | null;
  isStaleData: boolean;
  usernameInput: string;
  githubLoading: boolean;
  githubStatus: GitHubStatusBanner | null;
  shareNotice: string | null;
  isFullscreen: boolean;
  fullscreenNotice: string | null;
  infoOpen: boolean;
  noticeboardOpen: boolean;
  showCreatorCredit: boolean;
  onUsernameInputChange: (next: string) => void;
  onSubmitUsername: (raw: string) => void;
  onReturnToDemo: () => void;
  onShareLink: () => void;
  onRetryGitHub: () => void;
  onDismissStatus: () => void;
  onToggleFullscreen: () => void;
  onEnterFocusMode: () => void;
  onToggleInfo: () => void;
  onToggleNoticeboard: () => void;
}

export function TopHud({
  lightingMode,
  timeState,
  isDemoData,
  artMode,
  activeUsername,
  isStaleData,
  usernameInput,
  githubLoading,
  githubStatus,
  shareNotice,
  isFullscreen,
  fullscreenNotice,
  infoOpen,
  noticeboardOpen,
  showCreatorCredit,
  onUsernameInputChange,
  onSubmitUsername,
  onReturnToDemo,
  onShareLink,
  onRetryGitHub,
  onDismissStatus,
  onToggleFullscreen,
  onEnterFocusMode,
  onToggleInfo,
  onToggleNoticeboard,
}: TopHudProps) {
  const isDark = lightingMode === "night" || lightingMode === "dusk";
  const surface = isDark ? "hud-night" : "hud-day";
  const btnIdle = isDark
    ? "border-[#3c4a66] bg-[#1e2638]/70 text-[#d9d0c0] hover:bg-[#2a344c]"
    : "border-[#c4ab8a] bg-[#fbf5e9]/80 text-[#3c2c20] hover:bg-[#efe3cd]";
  const btnActive = isDark
    ? "border-[#e0a848] bg-[#e0a848]/20 text-[#ffe1a0]"
    : "border-[#9f3822] bg-[#b4462c] text-[#fbf5ea]";
  const hourlyLabel = formatHourlyAtmosphereLabel(timeState);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitUsername(usernameInput);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-1.5 p-2 sm:gap-2 sm:p-4">
      {/* Top Left: Compact GitHem Branding + Username Entry + Optional Creator Credit */}
      <div className="pointer-events-auto flex max-w-full flex-col gap-1.5">
        <div
          data-testid="top-brand-hud"
          className={`flex flex-wrap items-center gap-2 rounded-sm border px-2.5 py-1.5 sm:px-3 ${surface}`}
        >
          <div className="leading-none">
            <h1 className="font-serif text-lg font-semibold tracking-tight sm:text-xl">
              Git<span className={isDark ? "text-[#e8b863]" : "text-[#b4462c]"}>Hem</span>
            </h1>
            <p className={`hidden font-serif text-[11px] italic lg:block ${isDark ? "text-[#b7afa1]" : "text-[#6a5545]"}`}>
              {SITE_CONFIG.vietnameseTagline}
            </p>
          </div>

          {artMode === "legacy" && (
            <span
              data-testid="legacy-mode-badge"
              className={`rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] ${
                isDark
                  ? "border-[#8ca2c4]/60 bg-[#243248]/70 text-[#d8e6fc]"
                  : "border-[#5d718f]/50 bg-[#e6eef8]/95 text-[#2d405c]"
              }`}
            >
              Legacy 960
            </span>
          )}

          {isDemoData ? (
            <span
              data-testid="demo-data-badge"
              className={`rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.1em] ${
                isDark
                  ? "border-[#e0a848]/50 bg-[#e0a848]/15 text-[#ffd98a]"
                  : "border-[#b4462c]/45 bg-[#b4462c]/10 text-[#8c331e]"
              }`}
            >
              Demo Data
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-1">
              <span
                data-testid="live-user-badge"
                className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                  isDark
                    ? "border-[#66b8b0]/60 bg-[#24474a]/60 text-[#ccf5f0]"
                    : "border-[#2c6b66]/45 bg-[#d9f0ee]/90 text-[#1b4a46]"
                }`}
              >
                @{activeUsername}
                {isStaleData && (
                  <span
                    data-testid="stale-data-badge"
                    className="rounded-[2px] bg-[#b46b2c]/25 px-1 text-[8px] uppercase tracking-wider"
                  >
                    Stale
                  </span>
                )}
              </span>
              <button
                type="button"
                data-testid="share-user-btn"
                onClick={onShareLink}
                title="Copy shareable link for this neighborhood"
                className={`min-h-[30px] sm:min-h-[24px] rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-medium transition-colors ${btnIdle}`}
              >
                Copy Link
              </button>
              <button
                type="button"
                data-testid="return-demo-btn"
                onClick={onReturnToDemo}
                title="Return to demo neighborhood"
                className={`min-h-[30px] sm:min-h-[24px] rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-medium transition-colors ${btnIdle}`}
              >
                Demo
              </button>
            </div>
          )}

          {/* Compact GitHub Username Lookup Form */}
          <form
            data-testid="github-user-form"
            onSubmit={handleFormSubmit}
            className="flex items-center gap-1"
            role="search"
            aria-label="Look up a public GitHub username"
          >
            <input
              type="text"
              value={usernameInput}
              onChange={(e) => onUsernameInputChange(e.target.value)}
              data-testid="github-username-input"
              aria-label="GitHub username"
              placeholder="GitHub username"
              maxLength={39}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className={`min-h-[34px] sm:min-h-[26px] w-[128px] sm:w-[144px] lg:w-[162px] rounded-sm border px-2 py-0.5 font-mono text-[11px] focus:outline-none focus:ring-1 ${
                isDark
                  ? "border-[#3c4a66] bg-[#141a28]/90 text-[#ece4d5] placeholder:text-[#8490a8] focus:ring-[#e8b863]"
                  : "border-[#c4ab8a] bg-[#fffaf0]/95 text-[#241b15] placeholder:text-[#8a7562] focus:ring-[#b4462c]"
              }`}
            />
            <button
              type="submit"
              data-testid="github-username-submit"
              aria-busy={githubLoading}
              className={`min-h-[34px] sm:min-h-[26px] rounded-sm border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${btnActive}`}
            >
              {githubLoading ? "..." : "Visit"}
            </button>
          </form>
        </div>

        {/* Independent vintage pixel-styled creator credit plaque (hidden when disabled or in Focus Mode) */}
        {showCreatorCredit && (
          <div
            data-testid="creator-credit"
            className={`w-fit rounded-[2px] border-2 px-2 py-0.5 font-mono text-[10px] leading-tight shadow-sm ${
              isDark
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
              aria-label="Lewis (@y0unglewis) on GitHub"
              className={`font-semibold underline underline-offset-2 transition-colors ${
                isDark
                  ? "text-[#ffd98a] hover:text-[#fff3cc]"
                  : "text-[#8c331e] hover:text-[#b4462c]"
              }`}
            >
              {SITE_CONFIG.creatorName} (@y0unglewis)
            </a>
          </div>
        )}

        {(githubStatus || shareNotice) && (
          <div
            role={githubStatus?.kind === "error" ? "alert" : "status"}
            data-testid="github-status-banner"
            className={`flex max-w-[min(calc(100vw-24px),420px)] items-center justify-between gap-2 rounded-sm border px-2.5 py-1 text-[11px] font-medium ${
              githubStatus?.kind === "error"
                ? isDark
                  ? "border-[#d46b53] bg-[#3b1f1a]/95 text-[#ffdfd6]"
                  : "border-[#a63d26] bg-[#fff0eb]/95 text-[#6e2112]"
                : githubStatus?.kind === "stale"
                  ? isDark
                    ? "border-[#d4a44d] bg-[#332916]/95 text-[#fce8be]"
                    : "border-[#a87822] bg-[#fff7e2]/95 text-[#5c3e08]"
                  : surface
            }`}
          >
            <span>{githubStatus?.message ?? shareNotice}</span>
            <div className="flex shrink-0 items-center gap-1">
              {githubStatus?.kind === "error" && githubStatus.retryable && (
                <button
                  type="button"
                  data-testid="github-retry-btn"
                  disabled={githubLoading}
                  onClick={onRetryGitHub}
                  className={`rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-medium transition-colors disabled:opacity-60 ${btnIdle}`}
                >
                  Retry
                </button>
              )}
              <button
                type="button"
                onClick={onDismissStatus}
                aria-label="Dismiss status message"
                className="shrink-0 rounded-sm px-1 font-mono text-[10px] opacity-80 hover:opacity-100"
              >
                x
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Top Right: Read-Only Local Hour Badge + Board, Focus, Fullscreen, and Info Controls */}
      <div className="pointer-events-auto ml-auto flex flex-col items-end gap-1.5">
        <div className={`flex flex-wrap items-center gap-1 rounded-sm border p-1 ${surface}`}>
          <span
            data-testid="local-time-badge"
            title={`Local hour in ${timeState.timeZone} (${timeState.isoDate}) - updates hourly`}
            className={`inline-flex min-h-[36px] sm:min-h-[28px] items-center rounded-sm border px-2 py-1 font-mono text-[11px] font-medium ${
              isDark
                ? "border-[#3c4a66]/80 bg-[#141b2a]/75 text-[#e8dcc7]"
                : "border-[#c4ab8a]/80 bg-[#f6ecd7]/90 text-[#3c2c20]"
            }`}
          >
            {hourlyLabel}
          </span>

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
