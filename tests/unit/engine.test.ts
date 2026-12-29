import { describe, expect, it } from "vitest";
import { DEMO_FIXTURE_MAP } from "@/domain/activity/fixtures";
import { buildAlleyScene } from "@/engine/alley-engine";
import { SCENE_CAPS, validateScenePlacements } from "@/engine/layout";

describe("Alley scene engine", () => {
  it("expands the world to 960x540 with 30x6 seamless ground tiles", () => {
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["medium-activity"]);
    expect(scene.width).toBe(960);
    expect(scene.height).toBe(540);
    expect(scene.tileSize).toBe(32);
    expect(scene.tiles).toHaveLength(180);
  });

  it("generates identical deterministic scenes across repeated calls", () => {
    const activity = DEMO_FIXTURE_MAP["medium-activity"];
    const first = buildAlleyScene(activity, { lightingMode: "day" });
    const second = buildAlleyScene(activity, { lightingMode: "day" });
    expect(second).toEqual(first);
  });

  it("preserves exact entity layout coordinates and seed across Dawn, Day, Dusk, and Night", () => {
    const modes = ["dawn", "day", "dusk", "night"] as const;
    for (const fixture of Object.values(DEMO_FIXTURE_MAP)) {
      const base = buildAlleyScene(fixture, { lightingMode: "day", calendarDate: "2026-05-10" });
      for (const mode of modes) {
        const candidate = buildAlleyScene(fixture, {
          lightingMode: mode,
          calendarDate: "2026-05-10",
        });
        expect(candidate.seed).toBe(base.seed);
        expect(candidate.tiles).toEqual(base.tiles);
        expect(candidate.counts).toEqual(base.counts);
        expect(candidate.wires).toEqual(base.wires);
        expect(candidate.interactiveSpots).toEqual(base.interactiveSpots);
        expect(candidate.waypoints).toEqual(base.waypoints);
        expect(candidate.entities.map((e) => ({ id: e.id, x: e.x, y: e.y, sortY: e.sortY }))).toEqual(
          base.entities.map((e) => ({ id: e.id, x: e.x, y: e.y, sortY: e.sortY })),
        );
      }
    }
  });

  it("keeps daily seed identical across hours of the same date and varies across dates", () => {
    const fixture = DEMO_FIXTURE_MAP["medium-activity"];
    const morning = buildAlleyScene(fixture, { lightingMode: "dawn", calendarDate: "2026-05-10" });
    const noon = buildAlleyScene(fixture, { lightingMode: "day", calendarDate: "2026-05-10" });
    const evening = buildAlleyScene(fixture, { lightingMode: "dusk", calendarDate: "2026-05-10" });
    const night = buildAlleyScene(fixture, { lightingMode: "night", calendarDate: "2026-05-10" });
    const nextDay = buildAlleyScene(fixture, { lightingMode: "day", calendarDate: "2026-05-11" });

    expect(morning.seed).toBe(noon.seed);
    expect(evening.seed).toBe(noon.seed);
    expect(night.seed).toBe(noon.seed);
    expect(nextDay.seed).not.toBe(noon.seed);
    expect(nextDay.seeds.dailyEnvSeed).not.toBe(noon.seeds.dailyEnvSeed);
  });

  it("maps zero activity to a closed quiet café with stacked stools and no customers", () => {
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["no-activity"]);
    expect(scene.cafeOpen).toBe(false);
    expect(scene.activityTier).toBe("quiet");
    expect(scene.counts.seatedCustomers).toBe(0);
    expect(scene.counts.standingCustomers).toBe(0);
    expect(scene.entities.some((e) => e.spriteId === "cafe_shutter_closed")).toBe(true);
    expect(scene.entities.some((e) => e.spriteId === "stool_stack_red")).toBe(true);
    expect(scene.entities.some((e) => e.spriteId === "stool_stack_blue")).toBe(true);
  });

  it("maps unavailable data to a neutral standby scene distinct from zero activity", () => {
    const quiet = buildAlleyScene(DEMO_FIXTURE_MAP["no-activity"]);
    const fallback = buildAlleyScene(DEMO_FIXTURE_MAP.unavailable);

    expect(fallback.activityTier).toBe("unavailable");
    expect(fallback.cafeOpen).toBe(true);
    expect(fallback.entities.some((e) => e.spriteId === "cafe_shutter_closed")).toBe(false);
    expect(fallback.entities.some((e) => e.spriteId === "table_low")).toBe(true);
    expect(fallback.counts.seatedCustomers).toBe(0);
    expect(fallback.seed).not.toBe(quiet.seed);
  });

  it("enforces quantity caps even with extreme contribution counts", () => {
    const extreme = {
      ...DEMO_FIXTURE_MAP["high-activity"],
      recentContributionCount: 9999,
      currentStreakDays: 365,
      longestStreakDays: 365,
    };
    const scene = buildAlleyScene(extreme);
    expect(scene.counts.seatedCustomers).toBeLessThanOrEqual(SCENE_CAPS.MAX_SEATED);
    expect(scene.counts.standingCustomers).toBeLessThanOrEqual(SCENE_CAPS.MAX_STANDING);
    expect(scene.counts.vehicles).toBeLessThanOrEqual(SCENE_CAPS.MAX_VEHICLES);
    expect(scene.counts.pedestrians).toBeLessThanOrEqual(SCENE_CAPS.MAX_PEDESTRIANS);
  });

  it("adds decorative elements for long contribution streaks", () => {
    const medium = buildAlleyScene(DEMO_FIXTURE_MAP["medium-activity"]);
    const streak = buildAlleyScene(DEMO_FIXTURE_MAP["long-streak"]);

    expect(medium.hasLongStreak).toBe(false);
    expect(streak.hasLongStreak).toBe(true);
    expect(streak.entities.some((e) => e.spriteId === "streak_string_lights")).toBe(true);
    expect(streak.entities.some((e) => e.spriteId === "streak_alley_garland")).toBe(true);
    expect(streak.entities.some((e) => e.spriteId === "streak_blossom_pot")).toBe(true);
    expect(streak.entities.some((e) => e.spriteId === "streak_chalkboard")).toBe(true);
    expect(medium.entities.some((e) => e.spriteId === "streak_string_lights")).toBe(false);
  });

  it("produces zero illegal overlaps across all six demo fixtures", () => {
    for (const fixture of Object.values(DEMO_FIXTURE_MAP)) {
      const scene = buildAlleyScene(fixture);
      const check = validateScenePlacements(scene.entities);
      expect(check.issues, `Fixture ${fixture.id} overlap issues`).toEqual([]);
      expect(check.valid).toBe(true);
    }
  });

  it("places HCMUTE, Residence No. 17, Komorebi, Seal mascot, Noticeboard, and campus waypoints", () => {
    const activeDay = buildAlleyScene(DEMO_FIXTURE_MAP["medium-activity"], { lightingMode: "day" });
    const activeNight = buildAlleyScene(DEMO_FIXTURE_MAP["medium-activity"], { lightingMode: "night" });
    const quietNight = buildAlleyScene(DEMO_FIXTURE_MAP["no-activity"], { lightingMode: "night" });

    // Key landmarks present
    for (const id of [
      "bldg_komorebi",
      "bldg_tap_hoa",
      "bldg_residence_17",
      "townhouse_cafe",
      "bldg_sua_xe",
      "side_alley_receding",
      "bldg_hcmute_campus",
      "seal_cafe_sign",
      "seal_cafe_emblem",
      "noticeboard_hem",
      "komorebi_tree",
      "hcmute_flag",
      "bike_rack",
    ]) {
      expect(activeDay.entities.some((e) => e.spriteId === id), `Missing ${id}`).toBe(true);
    }

    // Residence No. 17 lit/unlit room states & identical Day/Night coordinates
    expect(activeDay.room17Lit).toBe(false);
    expect(activeNight.room17Lit).toBe(true);
    expect(quietNight.room17Lit).toBe(false);
    const dayRoom = activeDay.entities.find((e) => e.id === "arch_res17_room");
    const nightRoom = activeNight.entities.find((e) => e.id === "arch_res17_room");
    expect(dayRoom?.spriteId).toBe("res17_room_unlit");
    expect(nightRoom?.spriteId).toBe("res17_room_lit");
    expect(nightRoom?.x).toBe(dayRoom?.x);
    expect(nightRoom?.y).toBe(dayRoom?.y);

    // Interactive noticeboard & future HCMUTE waypoints present
    expect(activeDay.interactiveSpots.some((s) => s.id === "noticeboard")).toBe(true);
    expect(activeDay.waypoints.some((w) => w.kind === "campus_entry")).toBe(true);
    expect(activeDay.waypoints.some((w) => w.kind === "campus_exit")).toBe(true);
    expect(activeDay.waypoints.some((w) => w.kind === "bike_parking")).toBe(true);
  });
});
