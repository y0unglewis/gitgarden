"use client";

import type { ActivityProfile } from "@/domain/activity/schema";
import type { AlleySceneModel, LightingMode } from "@/engine/scene-types";

interface ActivitySummaryProps {
  activity: ActivityProfile;
  scene: AlleySceneModel;
  lightingMode: LightingMode;
}

export function ActivitySummary({
  activity,
  scene,
  lightingMode,
}: ActivitySummaryProps) {
  const isNight = lightingMode === "night";
  const isUnavailable = activity.availability === "unavailable";
  const maxDaily = Math.max(
    1,
    ...activity.recentDailyContributions.map((d) => d.count),
  );

  const labelTone = isNight ? "text-[#8e95a6]" : "text-[#7a6656]";
  const valTone = isNight ? "text-[#f2eadb]" : "text-[#241b15]";
  const borderTone = isNight ? "border-[#2a3346]" : "border-[#d8c8af]";
  const cardBg = isNight ? "bg-[#1c2331]/80" : "bg-[#f8f2e7]/85";

  return (
    <section
      aria-label="Activity summary"
      data-testid="activity-summary"
      className={`mx-auto mt-5 w-full max-w-[960px] rounded-sm border p-4 sm:p-5 transition-colors duration-300 ${borderTone} ${cardBg}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="demo-data-badge"
              className={`rounded-sm border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] ${
                isNight
                  ? "border-[#e0a848]/50 bg-[#e0a848]/15 text-[#ffd98a]"
                  : "border-[#b4462c]/45 bg-[#b4462c]/10 text-[#8c331e]"
              }`}
            >
              Demo Data
            </span>
            <span className={`font-mono text-xs ${labelTone}`}>
              @{activity.username}
            </span>
          </div>
          <h2 className={`mt-1.5 font-serif text-lg font-medium ${valTone}`}>
            {activity.label}
          </h2>
          <p className={`mt-0.5 max-w-2xl text-sm leading-relaxed ${isNight ? "text-[#b6afa2]" : "text-[#5b4a3d]"}`}>
            {activity.description}
          </p>
        </div>

        <div className="font-mono text-[11px] uppercase tracking-wider text-right">
          <span className={labelTone}>Scene Status</span>
          <p className={`mt-0.5 font-medium ${valTone}`}>
            {scene.activityTier === "unavailable"
              ? "Standby Fallback"
              : scene.hasLongStreak
                ? `${scene.activityTier} · Long Streak`
                : scene.activityTier}
          </p>
        </div>
      </div>

      {/* Metrics grid — explicitly "Contributions" (never mislabeled as "Commits") */}
      <dl
        className={`mt-4 grid grid-cols-2 gap-4 border-t pt-4 sm:grid-cols-4 ${borderTone}`}
      >
        <div>
          <dt className={`font-mono text-[10px] uppercase tracking-[0.12em] ${labelTone}`}>
            Recent Contributions
          </dt>
          <dd
            data-testid="summary-contribution-count"
            className={`mt-1 font-mono text-xl font-medium ${valTone}`}
          >
            {isUnavailable ? "Unavailable" : activity.recentContributionCount}
          </dd>
        </div>
        <div>
          <dt className={`font-mono text-[10px] uppercase tracking-[0.12em] ${labelTone}`}>
            Current Streak
          </dt>
          <dd className={`mt-1 font-mono text-xl font-medium ${valTone}`}>
            {isUnavailable ? "—" : `${activity.currentStreakDays}d`}
          </dd>
        </div>
        <div>
          <dt className={`font-mono text-[10px] uppercase tracking-[0.12em] ${labelTone}`}>
            Longest Streak
          </dt>
          <dd className={`mt-1 font-mono text-xl font-medium ${valTone}`}>
            {isUnavailable ? "—" : `${activity.longestStreakDays}d`}
          </dd>
        </div>
        <div>
          <dt className={`font-mono text-[10px] uppercase tracking-[0.12em] ${labelTone}`}>
            Data Availability
          </dt>
          <dd
            data-testid="summary-availability"
            className={`mt-1 text-sm font-medium capitalize ${
              isUnavailable
                ? isNight
                  ? "text-[#e5b567]"
                  : "text-[#8c331e]"
                : isNight
                  ? "text-[#92c7bc]"
                  : "text-[#335b59]"
            }`}
          >
            {activity.availability}
          </dd>
        </div>
      </dl>

      {/* Minimalist 14-day contribution rhythm strip */}
      <div className={`mt-4 flex flex-col gap-2 border-t pt-3.5 sm:flex-row sm:items-end sm:justify-between ${borderTone}`}>
        <div className="flex-1">
          <p className={`font-mono text-[10px] uppercase tracking-[0.12em] ${labelTone}`}>
            14-Day Sample Contributions (Fixture Only)
          </p>
          {isUnavailable ? (
            <p className={`mt-2 text-xs italic ${labelTone}`}>
              No daily contribution records available for this fixture.
            </p>
          ) : (
            <div
              className="mt-2 flex h-9 items-end gap-1"
              aria-label="14-day contribution bar chart"
            >
              {activity.recentDailyContributions.map((day) => {
                const heightPct = day.count === 0 ? 10 : Math.max(20, Math.round((day.count / maxDaily) * 100));
                const barColor =
                  day.count === 0
                    ? isNight
                      ? "bg-[#2a3346]"
                      : "bg-[#ded0b9]"
                    : isNight
                      ? "bg-[#e0a848]"
                      : "bg-[#b4462c]";
                return (
                  <div
                    key={day.date}
                    title={`${day.date}: ${day.count} contributions`}
                    className={`flex-1 rounded-[1px] transition-all ${barColor}`}
                    style={{ height: `${heightPct}%` }}
                  />
                );
              })}
            </div>
          )}
        </div>

        <div className={`shrink-0 font-mono text-[10px] uppercase tracking-wider sm:text-right ${labelTone}`}>
          <span>Alley Cast: </span>
          <span className={valTone}>
            {scene.counts.seatedCustomers} seated · {scene.counts.vehicles} vehicles
          </span>
        </div>
      </div>
    </section>
  );
}
