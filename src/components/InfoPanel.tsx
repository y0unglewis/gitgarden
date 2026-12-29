"use client";

import { SITE_CONFIG } from "@/config/site";
import type { LightingMode } from "@/engine/scene-types";

interface InfoPanelProps {
  lightingMode: LightingMode;
  showCreatorCredit: boolean;
  onToggleCreatorCredit: (next: boolean) => void;
  onClose: () => void;
}

export function InfoPanel({
  lightingMode,
  showCreatorCredit,
  onToggleCreatorCredit,
  onClose,
}: InfoPanelProps) {
  const isNight = lightingMode === "night";
  const surface = isNight ? "hud-night" : "hud-day";
  const muted = isNight ? "text-[#b6afa2]" : "text-[#5b4a3d]";

  return (
    <aside
      role="dialog"
      aria-label="About GitHem"
      data-testid="info-panel"
      className={`fixed right-3 top-16 z-30 w-[min(calc(100vw-24px),340px)] rounded-sm border p-4 text-xs leading-relaxed ${surface}`}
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
        A peaceful pixel-art Vietnamese neighborhood (<code className="font-mono text-[10px]">960x540</code>)
        featuring <em>Komorebi (木漏れ日)</em> bookshop, <em>Tiệm Tạp Hóa</em>,{" "}
        <em>Residence No. 17</em>, <em>Xe Bánh Mì</em>, <em>Cà Phê Hẻm</em> with its white seal
        mascot, <em>Tiệm Sửa Xe</em>, <em>Hẻm 18</em>, and an artistic tribute to the <em>HCMUTE</em>{" "}
        campus entrance.
      </p>

      {/* Settings */}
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
          Demo mode (Phase 1.3.1): neighborhood activity, NPCs, road traffic, and animals run
          from deterministic demo fixtures. Live GitHub integration and automatic timezone lighting
          are not implemented yet.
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
              isNight ? "text-[#e8b863] hover:text-[#ffe1a0]" : "text-[#8c331e] hover:text-[#b4462c]"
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
              isNight ? "text-[#e8b863] hover:text-[#ffe1a0]" : "text-[#8c331e] hover:text-[#b4462c]"
            }`}
          >
            GitGarden
          </a>
        </p>
      </div>
    </aside>
  );
}
