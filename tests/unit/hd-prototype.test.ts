import { describe, expect, it } from "vitest";
import { DEMO_FIXTURE_MAP } from "@/domain/activity/fixtures";
import { parsePreviewParams } from "@/domain/preview-params";
import {
  HD_SIDEWALK_MAX_Y,
  HD_WORLD_HEIGHT,
  HD_WORLD_WIDTH,
  validateHdAssetRegistry,
} from "@/hd/hd-registry";
import {
  buildHdCafeScene,
  HD_ROAD_LANES,
  HD_VEHICLE_SPRITE_IDS,
  sortHdEntities,
  validateHdTrafficClearance,
} from "@/hd/hd-scene";
import {
  createInitialHdSimulation,
  HD_SIMULATION_CAPS,
  projectHdSimulationEntities,
  stepHdSimulation,
} from "@/hd/hd-simulation";

describe("Phase 2.1A HD Cà Phê Hẻm prototype", () => {
  it("validates every HD sprite sheet and frame bounding box/anchor", () => {
    const result = validateHdAssetRegistry();
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it("parses ?art=hd preview param safely and defaults invalid inputs to legacy", () => {
    expect(parsePreviewParams("?art=hd").artMode).toBe("hd");
    expect(parsePreviewParams("").artMode).toBe("legacy");
    expect(parsePreviewParams("?art=3d").artMode).toBe("legacy");
    expect(parsePreviewParams("?art=__proto__").artMode).toBe("legacy");
  });

  it("builds deterministic scenes, preserves layout across 4 lighting modes, and varies by activity", () => {
    const quiet = buildHdCafeScene(DEMO_FIXTURE_MAP["no-activity"], {
      lightingMode: "day",
      calendarDate: "2026-05-10",
    });
    const low = buildHdCafeScene(DEMO_FIXTURE_MAP["low-activity"], {
      lightingMode: "day",
      calendarDate: "2026-05-10",
    });
    const highDay = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], {
      lightingMode: "day",
      calendarDate: "2026-05-10",
    });
    const highDusk = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], {
      lightingMode: "dusk",
      calendarDate: "2026-05-10",
    });
    const highNight = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], {
      lightingMode: "night",
      calendarDate: "2026-05-10",
    });

    expect(highDay.width).toBe(HD_WORLD_WIDTH);
    expect(highDay.height).toBe(HD_WORLD_HEIGHT);
    expect(quiet.cafeOpen).toBe(false);
    expect(quiet.entities.some((e) => e.spriteId === "hd_cafe_facade_quiet")).toBe(true);
    expect(quiet.activeTableIds.length).toBe(0);

    expect(low.cafeOpen).toBe(true);
    expect(low.activeTableIds.length).toBe(1);
    expect(highDay.activeTableIds.length).toBe(3);

    // Exact same geometry & seed across lighting transitions
    expect(highDusk.seed).toBe(highDay.seed);
    expect(highNight.seed).toBe(highDay.seed);
    expect(highDusk.entities).toEqual(highDay.entities);
    expect(highNight.entities).toEqual(highDay.entities);
  });

  it("keeps barista occluded behind the counter and foreground foliage in foreground pass", () => {
    const scene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], { lightingMode: "dusk" });
    const sim = createInitialHdSimulation(scene);
    const dynamic = projectHdSimulationEntities(sim);
    const counter = scene.entities.find((e) => e.id === "hd_prop_cafe_counter");
    const barista = dynamic.find((e) => e.id.startsWith("hd_barista_"));

    expect(counter).toBeDefined();
    expect(barista).toBeDefined();
    const sorted = sortHdEntities([counter!, barista!]);
    expect(sorted[0]!.id).toBe(barista!.id);

    const fg = scene.entities.filter((e) => e.renderPass === "foreground");
    expect(fg.length).toBeGreaterThanOrEqual(2);
  });

  it("validates HD vehicle lane clearance and detects encroaching lanes", () => {
    const valid = validateHdTrafficClearance(
      HD_ROAD_LANES,
      HD_VEHICLE_SPRITE_IDS,
      HD_SIDEWALK_MAX_Y,
      HD_WORLD_HEIGHT,
    );
    expect(valid.issues).toEqual([]);
    expect(valid.valid).toBe(true);

    const invalid = validateHdTrafficClearance(
      { west: { y: 700 }, east: HD_ROAD_LANES.east },
      HD_VEHICLE_SPRITE_IDS,
      HD_SIDEWALK_MAX_Y,
      HD_WORLD_HEIGHT,
    );
    expect(invalid.valid).toBe(false);
  });

  it("steps HD simulation deterministically with animals alive at zero activity and pedestrians off roadway", () => {
    const quietScene = buildHdCafeScene(DEMO_FIXTURE_MAP["no-activity"], { calendarDate: "2026-05-10" });
    const quietSim = createInitialHdSimulation(quietScene);
    expect(quietSim.animals.length).toBe(2);

    const highScene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], { calendarDate: "2026-05-10" });
    const simA = createInitialHdSimulation(highScene);
    const simB = createInitialHdSimulation(highScene);

    for (let i = 0; i < 60; i++) {
      stepHdSimulation(simA, 100);
    }
    for (let i = 0; i < 300; i++) {
      stepHdSimulation(simB, HD_SIMULATION_CAPS.FIXED_STEP_MS);
    }

    expect(simA.elapsedMs).toBe(simB.elapsedMs);
    expect(projectHdSimulationEntities(simA)).toEqual(projectHdSimulationEntities(simB));
    expect(simA.npcs.every((n) => n.y <= HD_SIDEWALK_MAX_Y)).toBe(true);
    expect(simA.traffic.length).toBeLessThanOrEqual(HD_SIMULATION_CAPS.MAX_TRAFFIC);
  });
});
