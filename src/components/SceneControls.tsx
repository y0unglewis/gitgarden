"use client";

import type { DemoFixtureId } from "@/domain/activity/fixtures";
import { DEMO_FIXTURES } from "@/domain/activity/fixtures";
import type { LightingMode } from "@/engine/scene-types";

interface SceneControlsProps {
  fixtureId: DemoFixtureId;
  lightingMode: LightingMode;
  onSelectFixture: (id: DemoFixtureId) => void;
  onSelectLighting: (mode: LightingMode) => void;
}

export function SceneControls({
  fixtureId,
  lightingMode,
  onSelectFixture,
  onSelectLighting,
}: SceneControlsProps) {
  const isNight = lightingMode === "night";

  return (
    <div
      className={`mx-auto mt-5 flex w-full max-w-[960px] flex-col gap-3 border-y py-3.5 transition-colors duration-300 sm:flex-row sm:items-center sm:justify-between ${
        isNight ? "border-[#2a3346]" : "border-[#d8c8af]"
      }`}
    >
      {/* Demo Activity Fixtures Selector */}
      <div className="flex flex-col gap-1.5">
        <span
          className={`font-mono text-[10px] uppercase tracking-[0.14em] ${
            isNight ? "text-[#8e95a6]" : "text-[#7a6656]"
          }`}
        >
          Demo Activity Scenario
        </span>
        <div
          role="group"
          aria-label="Demo activity scenarios"
          className="flex flex-wrap gap-1.5"
        >
          {DEMO_FIXTURES.map((fixture) => {
            const active = fixture.id === fixtureId;
            return (
              <button
                key={fixture.id}
                type="button"
                aria-pressed={active}
                data-testid={`fixture-btn-${fixture.id}`}
                onClick={() => onSelectFixture(fixture.id as DemoFixtureId)}
                className={`rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? isNight
                      ? "border-[#e0a848] bg-[#e0a848]/20 text-[#ffe1a0]"
                      : "border-[#9f3822] bg-[#b4462c] text-[#fbf5ea]"
                    : isNight
                      ? "border-[#313c52] bg-[#1e2534] text-[#c7c0b3] hover:border-[#4b5875]"
                      : "border-[#cbb89c] bg-[#f8f2e7] text-[#45352a] hover:border-[#9e8669]"
                }`}
              >
                {fixture.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Day / Night Lighting Switch */}
      <div className="flex flex-col gap-1.5 sm:items-end">
        <span
          className={`font-mono text-[10px] uppercase tracking-[0.14em] ${
            isNight ? "text-[#8e95a6]" : "text-[#7a6656]"
          }`}
        >
          Lighting
        </span>
        <div
          role="group"
          aria-label="Lighting mode"
          className={`inline-flex w-fit overflow-hidden rounded-sm border ${
            isNight ? "border-[#313c52]" : "border-[#cbb89c]"
          }`}
        >
          <button
            type="button"
            aria-pressed={lightingMode === "day"}
            data-testid="lighting-btn-day"
            onClick={() => onSelectLighting("day")}
            className={`px-3 py-1 text-xs font-medium transition-colors ${
              lightingMode === "day"
                ? "bg-[#c58f32] text-[#241b15]"
                : "bg-[#1e2534] text-[#a99f91] hover:text-[#ece4d5]"
            }`}
          >
            Day
          </button>
          <button
            type="button"
            aria-pressed={lightingMode === "night"}
            data-testid="lighting-btn-night"
            onClick={() => onSelectLighting("night")}
            className={`px-3 py-1 text-xs font-medium transition-colors ${
              lightingMode === "night"
                ? "bg-[#31456b] text-[#f5ecd9]"
                : "bg-[#f8f2e7] text-[#45352a] hover:bg-[#ece2d1]"
            }`}
          >
            Night
          </button>
        </div>
      </div>
    </div>
  );
}
