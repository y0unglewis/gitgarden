import { describe, expect, it, vi } from "vitest";
import { DEMO_FIXTURE_MAP } from "@/domain/activity/fixtures";
import { buildAlleyScene } from "@/engine/alley-engine";
import { deriveSceneSeeds } from "@/engine/seed";
import { hasLaneClearance, isSlotAvailable, releaseSlot, reserveSlot } from "@/engine/simulation/occupancy";
import {
  OUTER_SIDEWALK_Y,
  ROAD_LANES,
  SIDEWALK_MAX_Y,
  TRAFFIC_SPRITE_IDS,
  UPPER_SIDEWALK_Y,
  computeSidewalkPath,
  validateTrafficLaneClearance,
} from "@/engine/simulation/paths";
import {
  SIMULATION_CAPS,
  createInitialSimulation,
  getPopulationProfile,
  projectSimulationEntities,
  stepSimulation,
} from "@/engine/simulation/simulation-engine";
import { startLivingSimulationLoop } from "@/renderer/animation-loop";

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

describe("Living simulation occupancy, sidewalk paths, traffic spacing & continuity", () => {
  it("enforces exclusive slot reservation and clean release", () => {
    const reserved: Record<string, string> = {};
    expect(isSlotAvailable(reserved, "seat_1")).toBe(true);
    expect(reserveSlot(reserved, "seat_1", "npc_1")).toBe(true);
    expect(isSlotAvailable(reserved, "seat_1", "npc_2")).toBe(false);
    expect(reserveSlot(reserved, "seat_1", "npc_2")).toBe(false);
    expect(isSlotAvailable(reserved, "seat_1", "npc_1")).toBe(true);
    releaseSlot(reserved, "seat_1", "npc_2");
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

  it("keeps rendered top and bottom bounds of every traffic sprite clear of the sidewalk", () => {
    const result = validateTrafficLaneClearance(ROAD_LANES, TRAFFIC_SPRITE_IDS, SIDEWALK_MAX_Y, 540);
    expect(result.valid, JSON.stringify(result.issues)).toBe(true);
    expect(result.issues).toHaveLength(0);

    // Deliberately move a lane close enough that the rendered sprite head encroaches onto the sidewalk
    const encroachingHead = validateTrafficLaneClearance(
      { west: { y: 448 }, east: ROAD_LANES.east },
      TRAFFIC_SPRITE_IDS,
      SIDEWALK_MAX_Y,
      540,
    );
    expect(encroachingHead.valid).toBe(false);
    expect(encroachingHead.issues.length).toBeGreaterThanOrEqual(TRAFFIC_SPRITE_IDS.length);

    // Deliberately move a lane directly onto the sidewalk anchor
    const onSidewalk = validateTrafficLaneClearance(
      { west: { y: 420 }, east: ROAD_LANES.east },
      TRAFFIC_SPRITE_IDS,
      SIDEWALK_MAX_Y,
      540,
    );
    expect(onSidewalk.valid).toBe(false);
    expect(onSidewalk.issues.some((issue) => issue.reason.includes("Lane anchor"))).toBe(true);
  });

  it("progresses animal movement and animation state over time even when quiet", () => {
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["no-activity"]);
    const sim = createInitialSimulation(scene);
    const initialSnapshot = sim.animals.map((a) => ({
      id: a.id,
      x: a.x,
      y: a.y,
      state: a.state,
      animTimeMs: a.animTimeMs,
      spriteId: a.spriteId,
    }));

    for (let i = 0; i < 200; i++) {
      stepSimulation(sim, 100, scene);
    }

    const movedOrChanged = sim.animals.some((animal, idx) => {
      const init = initialSnapshot[idx]!;
      return (
        Math.hypot(animal.x - init.x, animal.y - init.y) > 0.5 ||
        animal.state !== init.state ||
        animal.spriteId !== init.spriteId
      );
    });
    expect(movedOrChanged).toBe(true);
    expect(sim.animals.every((a, idx) => a.animTimeMs > initialSnapshot[idx]!.animTimeMs)).toBe(true);
  });

  it("spawns new visitor NPCs onto valid sidewalk paths when eligible", () => {
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["high-activity"]);
    const sim = createInitialSimulation(scene);
    // Keep storefront workers only so visitor slots are open and eligible
    sim.npcs = sim.npcs.filter((n) => n.state === "working");
    const workerCount = sim.npcs.length;
    sim.spawnCooldowns.npcMs = 0;

    stepSimulation(sim, 20, scene);

    expect(sim.npcs.length).toBeGreaterThan(workerCount);
    expect(sim.npcs.length).toBeLessThanOrEqual(SIMULATION_CAPS.MAX_NPCS);
    const spawned = sim.npcs[sim.npcs.length - 1]!;
    expect(spawned.state).toBe("walking");
    expect(spawned.y).toBeLessThanOrEqual(SIDEWALK_MAX_Y);
    expect(spawned.path.every((p) => p.y >= 354 && p.y <= SIDEWALK_MAX_Y)).toBe(true);
  });

  it("transitions dwelling NPCs to leaving, releases reserved slots, and despawns offscreen", () => {
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["medium-activity"]);
    const sim = createInitialSimulation(scene);
    const dwelling = sim.npcs.find((n) => n.state !== "working" && n.reservedSlotId !== null);
    expect(dwelling).toBeDefined();

    const targetNpcId = dwelling!.id;
    const slotId = dwelling!.reservedSlotId!;
    // Put NPC into its dwelling state right before timer expiration
    dwelling!.state = dwelling!.role === "coffee_customer" ? "drinking" : "shopping";
    dwelling!.stateTimerMs = 20;
    expect(isSlotAvailable(sim.reservedSlots, slotId)).toBe(false);

    stepSimulation(sim, 20, scene);

    expect(dwelling!.state).toBe("leaving");
    expect(dwelling!.reservedSlotId).toBeNull();
    expect(isSlotAvailable(sim.reservedSlots, slotId)).toBe(true);

    // Step until the departing NPC exits the scene cleanly
    for (let i = 0; i < 400; i++) {
      stepSimulation(sim, 100, scene);
      if (!sim.npcs.some((n) => n.id === targetNpcId)) break;
    }
    expect(sim.npcs.some((n) => n.id === targetNpcId)).toBe(false);
    expect(isSlotAvailable(sim.reservedSlots, slotId)).toBe(true);
  });

  it("keeps every pedestrian path strictly on the sidewalk (never inside vehicle lanes)", () => {
    const path = computeSidewalkPath({ x: 100, y: OUTER_SIDEWALK_Y }, { x: 440, y: 392 });
    expect(path.length).toBeGreaterThanOrEqual(2);
    expect(path.every((p) => p.y >= 354 && p.y <= SIDEWALK_MAX_Y)).toBe(true);
    expect(path.some((p) => p.y === OUTER_SIDEWALK_Y)).toBe(true);

    const innerPath = computeSidewalkPath({ x: 100, y: 380 }, { x: 440, y: 392 });
    expect(innerPath.every((p) => p.y >= 354 && p.y <= SIDEWALK_MAX_Y)).toBe(true);
    expect(innerPath.some((p) => p.y === UPPER_SIDEWALK_Y)).toBe(true);
  });

  it("prevents faster vehicles from overtaking/overlapping slower vehicles in the same lane", () => {
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["high-activity"]);
    const sim = createInitialSimulation(scene);
    sim.traffic = [
      {
        id: "slow_leader",
        kind: "cyclist",
        spriteId: "traffic_cyclist",
        lane: "east",
        x: 300,
        y: ROAD_LANES.east.y,
        speedPxPerSec: 25,
        animTimeMs: 0,
      },
      {
        id: "fast_follower",
        kind: "motorbike_a",
        spriteId: "traffic_motorbike_a",
        lane: "east",
        x: 200,
        y: ROAD_LANES.east.y,
        speedPxPerSec: 80,
        animTimeMs: 0,
      },
    ];

    for (let i = 0; i < 80; i++) {
      stepSimulation(sim, 100, scene);
      const leader = sim.traffic.find((v) => v.id === "slow_leader");
      const follower = sim.traffic.find((v) => v.id === "fast_follower");
      if (leader && follower) {
        expect(leader.x - follower.x).toBeGreaterThanOrEqual(SIMULATION_CAPS.HARD_VEHICLE_STOP_GAP - 0.1);
      }
    }
  });

  it("maintains zero pedestrian-roadway overlap, zero vehicle overlap, and unique bird perches for 120s across all fixtures", () => {
    for (const fixture of Object.values(DEMO_FIXTURE_MAP)) {
      const scene = buildAlleyScene(fixture);
      const sim = createInitialSimulation(scene);
      let maxNpcs = 0;
      let maxTraffic = 0;
      let maxLeaves = 0;
      let maxPedY = 0;
      let minVehicleGap = Number.POSITIVE_INFINITY;
      let duplicatePerch = false;

      for (let tick = 0; tick < 1200; tick++) {
        stepSimulation(sim, 100, scene);

        if (sim.npcs.length > maxNpcs) maxNpcs = sim.npcs.length;
        if (sim.traffic.length > maxTraffic) maxTraffic = sim.traffic.length;
        if (sim.leaves.length > maxLeaves) maxLeaves = sim.leaves.length;

        for (const npc of sim.npcs) {
          if (npc.y > maxPedY) maxPedY = npc.y;
        }

        for (const laneName of ["east", "west"] as const) {
          const laneVehicles = sim.traffic
            .filter((v) => v.lane === laneName)
            .sort((a, b) => a.x - b.x);
          for (let i = 1; i < laneVehicles.length; i++) {
            const gap = laneVehicles[i]!.x - laneVehicles[i - 1]!.x;
            if (gap < minVehicleGap) minVehicleGap = gap;
          }
        }

        const birdPerches = sim.animals
          .filter((a) => a.species === "bird")
          .map((a) => a.baseSpotId);
        if (new Set(birdPerches).size !== birdPerches.length) {
          duplicatePerch = true;
        }
      }

      expect(maxNpcs, `${fixture.id} npc cap`).toBeLessThanOrEqual(SIMULATION_CAPS.MAX_NPCS);
      expect(maxTraffic, `${fixture.id} traffic cap`).toBeLessThanOrEqual(SIMULATION_CAPS.MAX_TRAFFIC);
      expect(maxLeaves, `${fixture.id} leaf cap`).toBeLessThanOrEqual(SIMULATION_CAPS.MAX_LEAVES);
      expect(maxPedY, `${fixture.id} pedestrian entered roadway`).toBeLessThanOrEqual(SIDEWALK_MAX_Y);
      expect(minVehicleGap, `${fixture.id} same-lane vehicle overlap`).toBeGreaterThanOrEqual(
        SIMULATION_CAPS.HARD_VEHICLE_STOP_GAP - 0.1,
      );
      expect(duplicatePerch, `${fixture.id} duplicate bird perch`).toBe(false);
    }
  }, 30_000);

  it("produces identical state across differing render frequencies via fixed timestep", () => {
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["high-activity"]);
    const sim100 = createInitialSimulation(scene);
    const sim20 = createInitialSimulation(scene);
    const sim10 = createInitialSimulation(scene);

    for (let i = 0; i < 10; i++) stepSimulation(sim100, 100, scene);
    for (let i = 0; i < 50; i++) stepSimulation(sim20, 20, scene);
    for (let i = 0; i < 100; i++) stepSimulation(sim10, 10, scene);

    expect(sim100.elapsedMs).toBe(1000);
    expect(projectSimulationEntities(sim20)).toEqual(projectSimulationEntities(sim100));
    expect(projectSimulationEntities(sim10)).toEqual(projectSimulationEntities(sim100));
  });

  it("locks stationary waiting/shopping NPCs to neutral frame 0 when using walk sprites", () => {
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["medium-activity"]);
    const sim = createInitialSimulation(scene);
    const waiter = sim.npcs.find((n) => n.state === "waiting" || n.state === "shopping");
    expect(waiter).toBeDefined();
    waiter!.animTimeMs = 600;
    const projected = projectSimulationEntities(sim).find((e) => e.id === waiter!.id);
    expect(projected?.staticFrame).toBe(0);
  });

  it("maps contribution tiers honestly, keeping unavailable distinct from zero and animals alive", () => {
    const quietProfile = getPopulationProfile("quiet", false);
    const unavailableProfile = getPopulationProfile("unavailable", false);
    const highProfile = getPopulationProfile("high", false);

    expect(quietProfile.targetStudents).toBe(0);
    expect(unavailableProfile.targetVisitors).toBeGreaterThan(quietProfile.targetVisitors);
    expect(unavailableProfile.activeStorefronts.cafe).toBe(true);
    expect(highProfile.targetVisitors).toBeGreaterThan(unavailableProfile.targetVisitors);

    const quietScene = buildAlleyScene(DEMO_FIXTURE_MAP["no-activity"]);
    const quietSim = createInitialSimulation(quietScene);
    expect(quietSim.animals.some((a) => a.species === "cat")).toBe(true);
    expect(quietSim.animals.some((a) => a.species === "dog")).toBe(true);
    expect(quietSim.animals.some((a) => a.species === "bird")).toBe(true);
  });

  it("advances NPCs and traffic inside startLivingSimulationLoop and cleans up on stop (kills M1)", () => {
    let now = 0;
    let rafSeq = 1;
    const rafCallbacks = new Map<number, FrameRequestCallback>();
    const listeners = new Map<string, EventListener>();

    const origWindow = globalThis.window;
    const origDocument = globalThis.document;
    const origPerf = globalThis.performance;

    globalThis.performance = { now: () => now } as Performance;
    globalThis.document = {
      hidden: false,
      addEventListener: vi.fn((type: string, cb: EventListener) => listeners.set(type, cb)),
      removeEventListener: vi.fn((type: string) => listeners.delete(type)),
    } as unknown as Document;
    globalThis.window = {
      requestAnimationFrame: vi.fn((cb: FrameRequestCallback) => {
        const id = rafSeq++;
        rafCallbacks.set(id, cb);
        return id;
      }),
      cancelAnimationFrame: vi.fn((id: number) => {
        rafCallbacks.delete(id);
      }),
    } as unknown as Window & typeof globalThis;

    try {
      const scene = buildAlleyScene(DEMO_FIXTURE_MAP["high-activity"]);
      const renders: Array<{ elapsed: number; trafficX: number; walkerX: number; walkerY: number }> = [];
      const stop = startLivingSimulationLoop({
        scene,
        reducedMotion: false,
        frameIntervalMs: 33,
        onRender: (elapsedMs, _entities, sim) => {
          const walker = sim.npcs.find((n) => n.state === "walking");
          renders.push({
            elapsed: elapsedMs,
            trafficX: sim.traffic[0]?.x ?? 0,
            walkerX: walker?.x ?? 0,
            walkerY: walker?.y ?? 0,
          });
        },
      });

      // Pump 10 real animation frames (50ms each = 500ms)
      for (let i = 0; i < 10; i++) {
        now += 50;
        const pending = Array.from(rafCallbacks.values());
        rafCallbacks.clear();
        for (const cb of pending) cb(now);
      }

      expect(renders.length).toBeGreaterThanOrEqual(5);
      const first = renders[0]!;
      const last = renders[renders.length - 1]!;
      expect(last.elapsed).toBeGreaterThan(first.elapsed);
      expect(last.trafficX).not.toBe(first.trafficX);
      expect(Math.hypot(last.walkerX - first.walkerX, last.walkerY - first.walkerY)).toBeGreaterThan(2);

      stop();
      expect(globalThis.window.cancelAnimationFrame).toHaveBeenCalled();
      expect(globalThis.document.removeEventListener).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
    } finally {
      globalThis.window = origWindow;
      globalThis.document = origDocument;
      globalThis.performance = origPerf;
    }
  });
});
