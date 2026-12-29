"use client";

import type { LightingMode } from "@/engine/scene-types";

interface InfoPanelProps {
  lightingMode: LightingMode;
  onClose: () => void;
}

export function InfoPanel({ lightingMode, onClose }: InfoPanelProps) {
  const isNight = lightingMode === "night";
  const surface = isNight ? "hud-night" : "hud-day";
  const muted = isNight ? "text-[#b6afa2]" : "text-[#5b4a3d]";

  return (
    <aside
      role="dialog"
      aria-label="About GitHẻm"
      data-testid="info-panel"
      className={`fixed right-3 top-16 z-30 w-[min(calc(100vw-24px),340px)] rounded-sm border p-4 text-xs leading-relaxed ${surface}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-serif text-base font-semibold">About GitHẻm</h2>
          <p className={`font-serif italic ${muted}`}>Every commit tells a story.</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          data-testid="info-close-btn"
          aria-label="Close info panel"
          className="rounded-sm border border-current/25 px-1.5 py-0.5 font-mono text-[10px] hover:bg-current/10"
        >
          Close
        </button>
      </div>

      <p className={`mt-2.5 ${muted}`}>
        A handcrafted pixel-art Southern Vietnamese neighborhood (2000s–2010s) built on a
        deterministic <code className="font-mono text-[10px]">960×540</code> world featuring{" "}
        <em>Cà Phê Hẻm</em>, <em>Tiệm Tạp Hóa</em>, <em>Xe Bánh Mì</em>,{" "}
        <em>Tiệm Sửa Xe</em>, and the receding <em>Hẻm 18</em> side alley.
      </p>

      <div className="mt-3 border-t border-current/15 pt-2.5">
        <p className="font-mono text-[10px] uppercase tracking-wider opacity-80">Controls</p>
        <ul className={`mt-1 space-y-0.5 ${muted}`}>
          <li>• Drag canvas or use + / − buttons to explore &amp; zoom</li>
          <li>• Press <kbd className="font-mono">F</kbd> for Focus Mode, <kbd className="font-mono">Esc</kbd> to restore</li>
          <li>• Camera position stays intact when switching scenarios or lighting</li>
        </ul>
      </div>

      <div className="mt-3 border-t border-current/15 pt-2.5 text-[11px]">
        <p className={muted}>
          Phase 1.1 displays curated demonstration fixtures only (no live GitHub API or database).
        </p>
        <p className="mt-1.5">
          Conceptual predecessor:{" "}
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
