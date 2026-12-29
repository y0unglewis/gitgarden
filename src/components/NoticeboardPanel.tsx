"use client";

import { useEffect, useRef, useState } from "react";
import { SITE_CONFIG } from "@/config/site";
import type { LightingMode } from "@/engine/scene-types";

interface NoticeboardPanelProps {
  lightingMode: LightingMode;
  message: string;
  onSaveMessage: (next: string) => void;
  onResetMessage: () => void;
  onClose: () => void;
}

export function NoticeboardPanel({
  lightingMode,
  message,
  onSaveMessage,
  onResetMessage,
  onClose,
}: NoticeboardPanelProps) {
  const [draft, setDraft] = useState(message);
  const [savedNotice, setSavedNotice] = useState(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  // Move focus into the dialog on open, trap Tab navigation, and restore focus on close
  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (e.shiftKey) {
        if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
        savedTimerRef.current = null;
      }
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, []);

  const isNight = lightingMode === "night" || lightingMode === "dusk";
  const surface = isNight ? "hud-night" : "hud-day";
  const muted = isNight ? "text-[#b6afa2]" : "text-[#5b4a3d]";
  const linkTone = isNight
    ? "text-[#e8b863] hover:text-[#ffe1a0]"
    : "text-[#8c331e] hover:text-[#b4462c]";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim().slice(0, 180) || SITE_CONFIG.defaultNoticeboardMessage;
    onSaveMessage(cleaned);
    setDraft(cleaned);
    setSavedNotice(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSavedNotice(false);
      savedTimerRef.current = null;
    }, 1800);
  };

  return (
    <aside
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Neighborhood Noticeboard"
      data-testid="noticeboard-panel"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className={`fixed left-1/2 top-1/2 z-40 max-h-[calc(100dvh-24px)] w-[min(calc(100vw-24px),380px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-sm border-2 p-3 sm:p-4 text-xs leading-relaxed ${
        isNight ? "border-[#8f6940]/70" : "border-[#734b2e]/75"
      } ${surface}`}
    >
      <div className="flex items-start justify-between gap-2 border-b border-current/15 pb-2.5">
        <div>
          <span className={`font-mono text-[9px] uppercase tracking-[0.16em] ${muted}`}>
            Bảng tin khu phố - Noticeboard
          </span>
          <h2 className="font-serif text-base font-semibold">{SITE_CONFIG.brandName}</h2>
        </div>
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          data-testid="noticeboard-close-btn"
          aria-label="Close noticeboard"
          className="min-h-[36px] sm:min-h-[28px] rounded-sm border border-current/25 px-2.5 py-1 font-mono text-[10px] hover:bg-current/10"
        >
          Close
        </button>
      </div>

      <p className={`mt-2.5 ${muted}`}>
        A quiet pixel-art Vietnamese neighborhood shaped around everyday university life,
        sidewalk coffee, and small creative memories.{" "}
        <span className="italic">{SITE_CONFIG.tagline}</span>
      </p>

      {/* Creator Credit & Optional Portfolio */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-current/15 pt-2.5 text-[11px]">
        <span>
          Creator:{" "}
          <a
            href={SITE_CONFIG.creatorGithubUrl}
            target="_blank"
            rel="noreferrer"
            data-testid="noticeboard-github-link"
            className={`font-medium underline underline-offset-2 ${linkTone}`}
          >
            {SITE_CONFIG.creatorName}
          </a>
        </span>
        {SITE_CONFIG.portfolioUrl && (
          <span>
            Portfolio:{" "}
            <a
              href={SITE_CONFIG.portfolioUrl}
              target="_blank"
              rel="noreferrer"
              data-testid="noticeboard-portfolio-link"
              className={`font-medium underline underline-offset-2 ${linkTone}`}
            >
              Visit site
            </a>
          </span>
        )}
      </div>

      {/* Editable Neighborhood Note */}
      <form onSubmit={handleSubmit} className="mt-3 border-t border-current/15 pt-2.5">
        <label
          htmlFor="noticeboard-note-input"
          className={`block font-mono text-[10px] uppercase tracking-wider ${muted}`}
        >
          Neighborhood Message (saved locally)
        </label>
        <textarea
          id="noticeboard-note-input"
          data-testid="noticeboard-note-input"
          rows={3}
          maxLength={180}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className={`mt-1.5 w-full resize-none rounded-sm border p-2 text-xs leading-snug focus:outline-none focus:ring-1 ${
            isNight
              ? "border-[#3c4a66] bg-[#141a28] text-[#ece4d5] focus:ring-[#e8b863]"
              : "border-[#c4ab8a] bg-[#fffaf0] text-[#241b15] focus:ring-[#b4462c]"
          }`}
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="noticeboard-reset-btn"
            onClick={() => {
              onResetMessage();
              setDraft(SITE_CONFIG.defaultNoticeboardMessage);
            }}
            className="min-h-[36px] sm:min-h-[28px] rounded-sm border border-current/25 px-2.5 py-1 text-[10px] font-medium hover:bg-current/10"
          >
            Reset
          </button>
          <div className="flex items-center gap-2">
            {savedNotice && (
              <span className="font-mono text-[10px] uppercase opacity-80">Saved</span>
            )}
            <button
              type="submit"
              data-testid="noticeboard-save-btn"
              className={`min-h-[36px] sm:min-h-[28px] rounded-sm border px-2.5 py-1 text-[11px] font-medium ${
                isNight
                  ? "border-[#e0a848] bg-[#e0a848]/20 text-[#ffe1a0]"
                  : "border-[#9f3822] bg-[#b4462c] text-[#fbf5ea]"
              }`}
            >
              Pin Note
            </button>
          </div>
        </div>
      </form>
    </aside>
  );
}
