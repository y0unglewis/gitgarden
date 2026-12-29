import { describe, expect, it } from "vitest";
import { DEMO_FIXTURE_MAP } from "@/domain/activity/fixtures";
import { buildAlleyScene } from "@/engine/alley-engine";
import { deriveSceneSeeds } from "@/engine/seed";
import { hasLaneClearance, isSlotAvailable, releaseSlot, reserveSlot } from "@/engine/simulation/occupancy";
import { CROSSWALK_XS, LOWER_WALKWAY_Y, ROAD_LANES, UPPER_SIDEWALK_Y, computeSidewalkPath } from "@/engine/simulation/paths";
import {
  SIMULATION_CAPS,
  createInitialSimulation,
  getPopulationProfile,
  projectSimulationEntities,
  stepSimulation,
} from "@/engine/simulation/simulation-engine";

describe("Deterministic daily seeds", () => {
  it("produces identical seeds for identical inputs regardless of username casing", () => {
    const a = deriveSceneSeeds({
      username: "DemoUser",
      calendarDate: "2026-05-10",
      availability: "available",
      recentContributionCount: 24,
      currentStreakDays: 6,
    });
    const b = deriveSceneSeeds({
      username: "demouser",
      calendarDate: "2026-05-10",
      availability: "available",
      recentContributionCount: 24,
      currentStreakDays: 6,
    });
    expect(b).toEqual(a);
  });

  it("varies daily environment props across dates while keeping fixed landmarks invariant", () => {
    const activity = DEMO_FIXTURE_MAP["medium-activity"];
    const dayA = buildAlleyScene(activity, { calendarDate: "2026-05-01" });
    const dayB = buildAlleyScene(activity, { calendarDate: "2026-05-02" });

    expect(dayB.seeds.dailyEnvSeed).not.toBe(dayA.seeds.dailyEnvSeed);
    expect(dayB.seed).not.toBe(dayA.seed);

    // Fixed major landmarks NEVER relocate across daily variations
    const fixedIds = [
      "arch_komorebi",
      "arch_tap_hoa",
      "arch_residence_17",
      "arch_townhouse_cafe",
      "arch_sua_xe",
      "arch_side_alley",
      "arch_hcmute_campus",
      "prop_noticeboard_hem",
    ];
    for (const id of fixedIds) {
      const a = dayA.entities.find((e) => e.id === id);
      const b = dayB.entities.find((e) => e.id === id);
      expect(a).toBeDefined();
      expect(b?.x).toBe(a?.x);
      expect(b?.y).toBe(a?.y);
    }

    // At least one daily prop or table item should differ across two dates over a small range
    let foundVariation = false;
    for (let d = 1; d <= 10; d++) {
      const candidate = buildAlleyScene(activity, {
        calendarDate: `2026-05-${String(d).padStart(2, "0")}`,
      });
      const sigA = dayA.entities
        .filter((e) => e.id.startsWith("daily_") || e.id.endsWith("_top_prop"))
        .map((e) => `${e.id}:${e.spriteId}:${e.x},${e.y}`)
        .join("|");
      const sigC = candidate.entities
        .filter((e) => e.id.startsWith("daily_") || e.id.endsWith("_top_prop"))
        .map((e) => `${e.id}:${e.spriteId}:${e.x},${e.y}`)
        .join("|");
      if (sigC !== sigA) {
        foundVariation = true;
        break;
      }
    }
    expect(foundVariation).toBe(true);
  });
});

describe("Living simulation occupancy, paths, traffic, and population", () => {
  it("enforces exclusive slot reservation and clean release", () => {
    const reserved: Record<string, string> = {};
    expect(isSlotAvailable(reserved, "seat_1")).toBe(true);
    expect(reserveSlot(reserved, "seat_1", "npc_1")).toBe(true);
    expect(isSlotAvailable(reserved, "seat_1", "npc_2")).toBe(false);
    expect(reserveSlot(reserved, "seat_1", "npc_2")).toBe(false);
    expect(isSlotAvailable(reserved, "seat_1", "npc_1")).toBe(true);
    releaseSlot(reserved, "seat_1", "npc_2"); // wrong owner cannot release
    expect(isSlotAvailable(reserved, "seat_1")).toBe(false);
    releaseSlot(reserved, "seat_1", "npc_1");
    expect(isSlotAvailable(reserved, "seat_1")).toBe(true);
  });

  it("enforces traffic lane clearance to avoid vehicle collisions", () => {
    const traffic = [
      {
        id: "t1",
        kind: "motorbike_a" as const,
        spriteId: "traffic_motorbike_a" as const,
        lane: "east" as const,
        x: 200,
        y: ROAD_LANES.east.y,
        speedPxPerSec: 60,
        animTimeMs: 0,
      },
    ];
    expect(hasLaneClearance(traffic, "east", 260, 140)).toBe(false);
    expect(hasLaneClearance(traffic, "east", 400, 140)).toBe(true);
    expect(hasLaneClearance(traffic, "west", 200, 140)).toBe(true);
  });

  it("routes sidewalk crossings via designated crosswalks outside buildings", () => {
    const path = computeSidewalkPath({ x: 100, y: LOWER_WALKWAY_Y }, { x: 440, y: 392 });
    expect(path.length).toBeGreaterThanOrEqual(4);
    expect(path.some((p) => CROSSWALK_XS.includes(p.x))).toBe(true);
    expect(path.every((p) => p.y >= 354)).toBe(true);
    expect(path.some((p) => p.y === UPPER_SIDEWALK_Y)).toBe(true);
  });

  it("maps contribution tiers honestly, keeping unavailable distinct from zero and animals alive", () => {
    const quietProfile = getPopulationProfile("quiet", false);
    const unavailableProfile = getPopulationProfile("unavailable", false);
    const highProfile = getPopulationProfile("high", false);

    expect(quietProfile.targetStudents).toBe(0);
    expect(unavailableProfile.targetVisitors).toBeGreaterThan(quietProfile.targetVisitors);
    expect(unavailableProfile.activeStorefronts.cafe).toBe(true);
    expect(highProfile.targetVisitors).toBeGreaterThan(unavailableProfile.targetVisitors);

    // Animals MUST stay active even when contribution count is zero (quiet)
    const quietScene = buildAlleyScene(DEMO_FIXTURE_MAP["no-activity"]);
    const quietSim = createInitialSimulation(quietScene);
    expect(quietSim.animals.some((a) => a.species === "cat")).toBe(true);
    expect(quietSim.animals.some((a) => a.species === "dog")).toBe(true);
    expect(quietSim.animals.some((a) => a.species === "bird")).toBe(true);
  });

  it("produces deterministic initial simulation and clamps extreme delta times", () => {
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["high-activity"]);
    const simA = createInitialSimulation(scene);
    const simB = createInitialSimulation(scene);
    expect(projectSimulationEntities(simB)).toEqual(projectSimulationEntities(simA));

    // Extreme delta (e.g. 60s background tab suspension) must clamp to MAX_DT_MS
    stepSimulation(simA, 60_000, scene);
    expect(simA.elapsedMs).toBe(SIMULATION_CAPS.MAX_DT_MS);
    expect(simA.npcs.length).toBeLessThanOrEqual(SIMULATION_CAPS.MAX_NPCS);
    expect(simA.traffic.length).toBeLessThanOrEqual(SIMULATION_CAPS.MAX_TRAFFIC);
  });

  it("advances NPCs, traffic lanes, animals, and falling leaves smoothly without exceeding caps", () => {
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["high-activity"]);
    const sim = createInitialSimulation(scene);
    const startTrafficX = sim.traffic[0]?.x;

    // Step 20 seconds in crisp 100ms increments
    for (let i = 0; i < 200; i++) {
      stepSimulation(sim, 100, scene);
      expect(sim.npcs.length).toBeLessThanOrEqual(SIMULATION_CAPS.MAX_NPCS);
      expect(sim.traffic.length).toBeLessThanOrEqual(SIMULATION_CAPS.MAX_TRAFFIC);
      expect(sim.leaves.length).toBeLessThanOrEqual(SIMULATION_CAPS.MAX_LEAVES);

      // Verify all traffic stays in its assigned Y lane & within spawn/despawn margin
      for (const veh of sim.traffic) {
        expect(veh.y).toBe(ROAD_LANES[veh.lane].y);
        expect(veh.x).toBeGreaterThanOrEqual(-56);
        expect(veh.x).toBeLessThanOrEqual(1016);
      }
    }

    expect(sim.elapsedMs).toBe(20_000);
    if (startTrafficX !== undefined && sim.traffic[0]) {
      expect(sim.traffic[0].x).not.toBe(startTrafficX);
    }

    const projected = projectSimulationEntities(sim);
    expect(projected.some((e) => e.renderPass === "ySorted")).toBe(true);
    expect(projected.some((e) => e.renderPass === "overhead")).toBe(true);
  });
});
