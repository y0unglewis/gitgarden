"use client";

import { SITE_CONFIG } from "@/config/site";
import {
  COMMON_TIMEZONES,
  formatHourlyAtmosphereLabel,
  type LocalTimeSnapshot,
} from "@/domain/time/local-time";
import type { LightingMode } from "@/engine/scene-types";

interface InfoPanelProps {
  lightingMode: LightingMode;
  artMode: "hd" | "legacy";
  timeState: LocalTimeSnapshot;
  preferredTimeZone: string | null;
  showCreatorCredit: boolean;
  onSelectTimeZone: (tz: string | null) => void;
  onToggleCreatorCredit: (next: boolean) => void;
  onClose: () => void;
}

export function InfoPanel({
  lightingMode,
  artMode,
  timeState,
  preferredTimeZone,
  showCreatorCredit,
  onSelectTimeZone,
  onToggleCreatorCredit,
  onClose,
}: InfoPanelProps) {
  const isDark = lightingMode === "night" || lightingMode === "dusk";
  const surface = isDark ? "hud-night" : "hud-day";
  const muted = isDark ? "text-[#b6afa2]" : "text-[#5b4a3d]";
  const selectValue = preferredTimeZone ?? "device";
  const hasCustomNotInList =
    preferredTimeZone !== null &&
    !COMMON_TIMEZONES.some((option) => option.id === preferredTimeZone);

  return (
    <aside
      role="dialog"
      aria-label="About GitHem"
      data-testid="info-panel"
      className={`fixed right-3 top-16 z-30 max-h-[calc(100dvh-84px)] w-[min(calc(100vw-24px),340px)] overflow-y-auto overscroll-contain rounded-sm border p-4 text-xs leading-relaxed ${surface}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-serif text-base font-semibold">About {SITE_CONFIG.brandName}</h2>
          <p className={`font-serif italic ${muted}`}>{SITE_CONFIG.tagline}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          data-testid="info-close-btn"
          aria-label="Close info panel"
          className="min-h-[36px] sm:min-h-[28px] rounded-sm border border-current/25 px-2.5 py-1 font-mono text-[10px] hover:bg-current/10"
        >
          Close
        </button>
      </div>

      <p className={`mt-2.5 ${muted}`}>
        A peaceful pixel-art Vietnamese neighborhood (
        <code className="font-mono text-[10px]">{artMode === "hd" ? "2688x810" : "960x540"}</code>)
        featuring <em>Komorebi (木漏れ日)</em> bookshop, <em>Tiệm Tạp Hóa</em>,{" "}
        <em>Residence No. 17</em>, <em>Xe Bánh Mì</em>, <em>Cà Phê Hẻm</em> with its white seal
        mascot, <em>Tiệm Sửa Xe</em>, <em>Hẻm 18</em>, an artistic tribute to the <em>HCMUTE</em>{" "}
        campus entrance{artMode === "hd" ? ", and a Saigon bus stop with scheduled daily residents" : ""}.
        {artMode === "hd" ? " Classic 960x540 fallback remains available at ?art=legacy." : ""}
      </p>

      {/* Local Hour & Timezone Settings */}
      <div className="mt-3 border-t border-current/15 pt-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-[10px] uppercase tracking-wider opacity-80">
            Local Hour &amp; Timezone
          </p>
          <span
            data-testid="timezone-current-display"
            className="font-mono text-[10px] opacity-90"
          >
            {timeState.isoDate} · {formatHourlyAtmosphereLabel(timeState)}
          </span>
        </div>

        <p className={`text-[11px] ${muted}`}>
          Active timezone: <code className="font-mono text-[10px]">{timeState.timeZone}</code>{" "}
          ({preferredTimeZone ? "custom" : "device local"}) - updates hourly
        </p>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="timezone-use-device"
            aria-pressed={preferredTimeZone === null}
            onClick={() => onSelectTimeZone(null)}
            className={`min-h-[36px] sm:min-h-[28px] flex-1 rounded-sm border px-2 py-1 text-[11px] font-medium transition-colors ${
              preferredTimeZone === null
                ? isDark
                  ? "border-[#e0a848] bg-[#e0a848]/20 text-[#ffe1a0]"
                  : "border-[#9f3822] bg-[#b4462c] text-[#fbf5ea]"
                : "border-current/25 hover:bg-current/10"
            }`}
          >
            Use device timezone
          </button>
          <button
            type="button"
            data-testid="timezone-reset-btn"
            onClick={() => onSelectTimeZone(null)}
            className="min-h-[36px] sm:min-h-[28px] rounded-sm border border-current/25 px-2.5 py-1 text-[11px] font-medium hover:bg-current/10"
          >
            Reset
          </button>
        </div>

        <label className="block space-y-1">
          <span className={`text-[11px] ${muted}`}>Select timezone</span>
          <select
            data-testid="timezone-select"
            value={selectValue}
            onChange={(e) => {
              const val = e.target.value;
              onSelectTimeZone(val === "device" ? null : val);
            }}
            className={`w-full min-h-[36px] sm:min-h-[30px] rounded-sm border px-2 py-1 font-mono text-[11px] focus:outline-none focus:ring-1 ${
              isDark
                ? "border-[#3c4a66] bg-[#141a28] text-[#ece4d5] focus:ring-[#e8b863]"
                : "border-[#c4ab8a] bg-[#fffaf0] text-[#241b15] focus:ring-[#b4462c]"
            }`}
          >
            <option value="device">Device local timezone</option>
            {hasCustomNotInList && (
              <option value={preferredTimeZone!}>{preferredTimeZone} (Custom)</option>
            )}
            {COMMON_TIMEZONES.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Display Settings */}
      <div className="mt-3 border-t border-current/15 pt-2.5">
        <p className="font-mono text-[10px] uppercase tracking-wider opacity-80">Settings</p>
        <label className="mt-1.5 flex min-h-[36px] sm:min-h-[28px] cursor-pointer items-center justify-between gap-2">
          <span>Show creator credit</span>
          <input
            type="checkbox"
            checked={showCreatorCredit}
            onChange={(e) => onToggleCreatorCredit(e.target.checked)}
            data-testid="toggle-creator-credit"
            className="h-4 w-4 accent-[#b4462c]"
          />
        </label>
      </div>

      <div className="mt-3 border-t border-current/15 pt-2.5">
        <p className="font-mono text-[10px] uppercase tracking-wider opacity-80">Controls</p>
        <ul className={`mt-1 space-y-0.5 ${muted}`}>
          <li>- Click the neighborhood noticeboard (or press Board)</li>
          <li>- Drag, pinch, or use + / - buttons to explore &amp; zoom</li>
          <li>- Press <kbd className="font-mono">F</kbd> for Focus Mode, <kbd className="font-mono">Esc</kbd> to close panels</li>
        </ul>
      </div>

      <div className="mt-3 border-t border-current/15 pt-2.5 text-[11px] space-y-1.5">
        <p className={muted}>
          Phase 2.0: enter any public GitHub username in the top bar to generate a neighborhood from
          that account&apos;s public contribution calendar (contributions, not commit counts) via
          <code className="font-mono text-[10px]"> /api/github/contributions</code>. Without a
          username, GitHem shows clearly labeled deterministic demo data. Lighting and daily scene
          variation update automatically at each local hour boundary (Dawn 05-06, Day 07-16,
          Dusk 17-18, Night 19-04).
        </p>
        <p data-testid="hcmute-disclaimer" className={muted}>
          Disclaimer: GitHem is an independent creative project and is not affiliated with or
          endorsed by HCMUTE.
        </p>
        <p>
          Crafted by{" "}
          <a
            href={SITE_CONFIG.creatorGithubUrl}
            target="_blank"
            rel="noreferrer"
            className={`underline underline-offset-2 ${
              isDark ? "text-[#e8b863] hover:text-[#ffe1a0]" : "text-[#8c331e] hover:text-[#b4462c]"
            }`}
          >
            {SITE_CONFIG.creatorName}
          </a>{" "}
          - Inspired by{" "}
          <a
            href="https://github.com/y0unglewis/gitgarden"
            target="_blank"
            rel="noreferrer"
            className={`underline underline-offset-2 ${
              isDark ? "text-[#e8b863] hover:text-[#ffe1a0]" : "text-[#8c331e] hover:text-[#b4462c]"
            }`}
          >
            GitGarden
          </a>
        </p>
      </div>
    </aside>
  );
}
