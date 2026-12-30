import { describe, expect, it } from "vitest";
import { DEMO_FIXTURE_MAP } from "@/domain/activity/fixtures";
import { HD_ROADWAY_MIN_Y } from "@/hd/hd-registry";
import { reconcileBusStopForTime } from "@/hd/hd-residents";
import { buildHdCafeScene, HD_ROAD_LANES } from "@/hd/hd-scene";
import {
  createInitialHdSimulation,
  reconcileHdSimulationTime,
  stepHdSimulation,
  type HdSimulationState,
  type HdTrafficActor,
} from "@/hd/hd-simulation";
import { getHdVehicleHalfLength } from "@/hd/hd-vehicle";

function makeBaseState(traffic: HdTrafficActor[], localHour = 12): HdSimulationState {
  const scene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], {
    lightingMode: localHour >= 19 || localHour < 5 ? "night" : localHour >= 17 ? "dusk" : "day",
    calendarDate: "2026-05-10",
  });
  const state = createInitialHdSimulation(scene, {
    localDate: "2026-05-10",
    localHour,
    timeZone: "UTC",
  });
  state.traffic = traffic;
  return state;
}

function makeActor(
  id: string,
  spriteId: "hd_rider_scooter" | "hd_rider_delivery",
  lane: "east" | "west",
  x: number,
  speedPxPerSec: number,
): HdTrafficActor {
  return {
    id,
    spriteId,
    lane,
    x,
    y: HD_ROAD_LANES[lane].y,
    speedPxPerSec,
    currentSpeedPxPerSec: speedPxPerSec,
    animTimeMs: 0,
  } as HdTrafficActor;
}

function assertPerTickTrafficInvariants(
  prevTraffic: ReadonlyArray<{ id: string; lane: "east" | "west"; x: number; y: number; animTimeMs: number; spriteId: string }>,
  prevBus: { phase: string; x: number; animTimeMs: number },
  nextState: HdSimulationState,
  dtSec: number,
  maxSpeedPxPerSec: number,
  contextLabel: string,
): void {
  const prevById = new Map(prevTraffic.map((v) => [v.id, v]));

  // 1. Check per-vehicle movement, legal wrap vs illegal teleport, and sidewalk clearance
  for (const v of nextState.traffic) {
    const prev = prevById.get(v.id)!;
    const lane = HD_ROAD_LANES[v.lane];
    if (v.y < HD_ROADWAY_MIN_Y) {
      throw new Error(`${contextLabel} ${v.id} left roadway: y=${v.y} < ${HD_ROADWAY_MIN_Y}`);
    }

    const moved = Math.abs(v.x - prev.x);
    const isLegalWrap =
      (lane.dir === 1 && prev.x > lane.despawnX - 20 && v.x === lane.spawnX) ||
      (lane.dir === -1 && prev.x < lane.despawnX + 20 && v.x === lane.spawnX);

    if (!isLegalWrap) {
      const signedDx = (v.x - prev.x) * lane.dir;
      if (signedDx < -0.001) {
        throw new Error(`${contextLabel} ${v.id} moved backward (${prev.x} -> ${v.x})`);
      }
      if (moved > maxSpeedPxPerSec * dtSec + 0.05) {
        throw new Error(
          `${contextLabel} ${v.id} displacement exceeded bound (${prev.x} -> ${v.x}, moved=${moved})`,
        );
      }
      if (moved < 0.001 && v.animTimeMs !== prev.animTimeMs) {
        throw new Error(
          `${contextLabel} stopped ${v.id} did not freeze wheel animation (${prev.animTimeMs} -> ${v.animTimeMs})`,
        );
      }
    }
  }

  // 2. Check longitudinal spacing inside each lane (actual footprints + clearance margin)
  for (const laneName of ["east", "west"] as const) {
    const laneVehicles = nextState.traffic.filter((v) => v.lane === laneName);
    for (let i = 0; i < laneVehicles.length; i++) {
      for (let j = i + 1; j < laneVehicles.length; j++) {
        const a = laneVehicles[i]!;
        const b = laneVehicles[j]!;
        const minFootprint = getHdVehicleHalfLength(a.spriteId) + getHdVehicleHalfLength(b.spriteId);
        if (Math.abs(a.x - b.x) < minFootprint) {
          throw new Error(
            `${contextLabel} ${laneName} overlap ${a.id}(${a.x.toFixed(1)}) vs ${b.id}(${b.x.toFixed(1)}) < ${minFootprint}`,
          );
        }
      }
    }
  }

  // 3. Check westbound traffic vs active bus spacing & stopped bus wheel freeze
  const bus = nextState.residents.busStop;
  if (bus.busPhase !== "inactive") {
    for (const v of nextState.traffic.filter((t) => t.lane === "west")) {
      const minGap = getHdVehicleHalfLength(v.spriteId) + getHdVehicleHalfLength("hd_city_bus_closed");
      if (Math.abs(v.x - bus.busX) < minGap) {
        throw new Error(
          `${contextLabel} bus(${bus.busX.toFixed(1)}) overlap ${v.id}(${v.x.toFixed(1)}) < ${minGap}`,
        );
      }
    }
  }
  if (
    prevBus.phase === bus.busPhase &&
    (bus.busPhase === "boarding" || bus.busPhase === "doors_closing") &&
    "busAnimTimeMs" in bus &&
    (bus as { busAnimTimeMs: number }).busAnimTimeMs !== prevBus.animTimeMs
  ) {
    throw new Error(
      `${contextLabel} stopped bus wheel animation changed (${prevBus.animTimeMs} -> ${(bus as { busAnimTimeMs: number }).busAnimTimeMs})`,
    );
  }
}

function runScenario120s(state: HdSimulationState, label: string, maxSpeed = 140) {
  const dtMs = 20;
  const dtSec = dtMs / 1000;
  const ticks = 6000; // 120 seconds of simulated traffic

  for (let t = 0; t < ticks; t++) {
    const prevTraffic = state.traffic.map((v) => ({
      id: v.id,
      lane: v.lane,
      x: v.x,
      y: v.y,
      animTimeMs: v.animTimeMs,
      spriteId: v.spriteId,
    }));
    const busBefore = state.residents.busStop;
    const prevBus = {
      phase: busBefore.busPhase,
      x: busBefore.busX,
      animTimeMs: "busAnimTimeMs" in busBefore ? (busBefore as { busAnimTimeMs: number }).busAnimTimeMs : 0,
    };
    stepHdSimulation(state, dtMs, true);
    assertPerTickTrafficInvariants(prevTraffic, prevBus, state, dtSec, maxSpeed, `${label}@t=${t}`);
  }
}

describe("HD traffic continuity, wraparound regression, bus collision, and wheel animation sync", () => {
  it("REGRESSION: leader wraparound never teleports or pulls the following vehicle backward", () => {
    const state = makeBaseState([
      makeActor("lead", "hd_rider_scooter", "east", 2779, 100),
      makeActor("follow", "hd_rider_delivery", "east", 2620, 80),
    ]);

    const followBefore = state.traffic.find((v) => v.id === "follow")!.x;
    for (let i = 0; i < 5; i++) {
      stepHdSimulation(state, 20, true);
      const followAfter = state.traffic.find((v) => v.id === "follow")!.x;
      expect(followAfter, `follower must never jump backward on step ${i}`).toBeGreaterThanOrEqual(
        followBefore,
      );
      expect(Math.abs(followAfter - followBefore)).toBeLessThan(30);
    }
  });

  it("maintains zero teleports, overlaps, or sidewalk penetration for 120s across both lanes with mixed speeds", () => {
    const state = makeBaseState([
      makeActor("e1", "hd_rider_scooter", "east", 200, 95),
      makeActor("e2", "hd_rider_delivery", "east", 420, 65),
      makeActor("e3", "hd_rider_scooter", "east", 700, 120),
      makeActor("w1", "hd_rider_delivery", "west", 2400, 110),
      makeActor("w2", "hd_rider_scooter", "west", 2100, 72),
      makeActor("w3", "hd_rider_delivery", "west", 1600, 90),
    ]);
    runScenario120s(state, "mixed-lanes", 125);
  });

  it("freezes wheel animation for a vehicle stopped behind a suddenly halted leader", () => {
    const state = makeBaseState([
      makeActor("stopped_lead", "hd_rider_scooter", "east", 1000, 0),
      makeActor("follower", "hd_rider_delivery", "east", 870, 90),
    ]);

    // Step until follower settles completely behind halted leader
    for (let i = 0; i < 120; i++) {
      stepHdSimulation(state, 20, true);
    }
    const f = state.traffic.find((v) => v.id === "follower")!;
    const animBefore = f.animTimeMs;
    const xBefore = f.x;

    for (let i = 0; i < 30; i++) {
      stepHdSimulation(state, 20, true);
    }
    expect(f.x).toBe(xBefore);
    expect(f.animTimeMs).toBe(animBefore);
  });

  it("safely coordinates 18:00 bus arrival, boarding, doors_closing, and departure with westbound traffic", () => {
    const state = makeBaseState(
      [
        makeActor("w_ahead", "hd_rider_delivery", "west", 2620, 60),
        makeActor("w_behind", "hd_rider_scooter", "west", 3040, 110),
        makeActor("e_pass", "hd_rider_scooter", "east", 1950, 88),
      ],
      17,
    );
    state.residents.busStop = reconcileBusStopForTime(state.residents.busStop, "2026-05-10", 18, {
      reason: "hourly_tick",
      reducedMotion: false,
      timeZone: "UTC",
    });
    expect(state.residents.busStop.busPhase).toBe("bus_arriving");
    runScenario120s(state, "bus-18h", 120);
    expect(state.residents.busStop.busPhase).toBe("inactive");
    expect(state.residents.busStop.girlState).toBe("absent");
  });

  it("produces byte-identical deterministic traffic trajectories across repeated runs", () => {
    const run = () => {
      const s = makeBaseState([
        makeActor("e1", "hd_rider_scooter", "east", 200, 95),
        makeActor("e2", "hd_rider_delivery", "east", 500, 75),
        makeActor("w1", "hd_rider_delivery", "west", 2300, 100),
      ]);
      for (let i = 0; i < 1000; i++) stepHdSimulation(s, 20, true);
      return JSON.stringify({ traffic: s.traffic, bus: s.residents.busStop });
    };
    expect(run()).toBe(run());
  });

  it("REGRESSION: 18:00 bus spawn clears westbound scooter at spawnX=2780 (60px overlap case)", () => {
    const scene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], {
      lightingMode: "dusk",
      calendarDate: "2026-05-10",
    });
    const state = makeBaseState(
      [
        makeActor("w_spawn", "hd_rider_scooter", "west", 2780, 84),
        makeActor("e_pass", "hd_rider_scooter", "east", 1950, 88),
      ],
      17,
    );
    reconcileHdSimulationTime(state, scene, "2026-05-10", 18, {
      reason: "hourly_tick",
      reducedMotion: false,
      timeZone: "UTC",
    });
    expect(state.residents.busStop.busPhase).toBe("bus_arriving");
    const minGap = getHdVehicleHalfLength("hd_rider_scooter") + getHdVehicleHalfLength("hd_city_bus_closed");
    expect(
      Math.abs(state.residents.busStop.busX - 2780),
      "bus spawnX must clear westbound scooter at 2780 immediately at 18:00",
    ).toBeGreaterThanOrEqual(minGap);
    runScenario120s(state, "bus-spawn-2780", 120);
    expect(state.residents.busStop.busPhase).toBe("inactive");
    expect(state.residents.busStop.girlState).toBe("absent");
  });

  it("REGRESSION: 18:00 bus spawn clears westbound delivery at x=2740", () => {
    const scene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], {
      lightingMode: "dusk",
      calendarDate: "2026-05-10",
    });
    const state = makeBaseState(
      [makeActor("w_near", "hd_rider_delivery", "west", 2740, 80)],
      17,
    );
    reconcileHdSimulationTime(state, scene, "2026-05-10", 18, {
      reason: "hourly_tick",
      reducedMotion: false,
      timeZone: "UTC",
    });
    const minGap = getHdVehicleHalfLength("hd_rider_delivery") + getHdVehicleHalfLength("hd_city_bus_closed");
    expect(Math.abs(state.residents.busStop.busX - 2740)).toBeGreaterThanOrEqual(minGap);
    runScenario120s(state, "bus-spawn-2740", 120);
    expect(state.residents.busStop.busPhase).toBe("inactive");
    expect(state.residents.busStop.girlState).toBe("absent");
  });

  it("REGRESSION: 18:00 bus spawn clears westbound vehicles at exact busSpawnX=2840 and x=2660", () => {
    const scene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], {
      lightingMode: "dusk",
      calendarDate: "2026-05-10",
    });
    const state = makeBaseState(
      [
        makeActor("w_exact", "hd_rider_scooter", "west", 2840, 82),
        makeActor("w_ahead", "hd_rider_delivery", "west", 2660, 74),
      ],
      17,
    );
    reconcileHdSimulationTime(state, scene, "2026-05-10", 18, {
      reason: "hourly_tick",
      reducedMotion: false,
      timeZone: "UTC",
    });
    const minExact = getHdVehicleHalfLength("hd_rider_scooter") + getHdVehicleHalfLength("hd_city_bus_closed");
    expect(Math.abs(state.residents.busStop.busX - 2840)).toBeGreaterThanOrEqual(minExact);
    runScenario120s(state, "bus-spawn-2840-2660", 120);
    expect(state.residents.busStop.busPhase).toBe("inactive");
    expect(state.residents.busStop.girlState).toBe("absent");
  });

  it("REGRESSION: direct reconcileBusStopForTime without westVehicles is validated before first bus step", () => {
    const state = makeBaseState(
      [makeActor("w_spawn", "hd_rider_scooter", "west", 2780, 84)],
      17,
    );
    state.residents.busStop = reconcileBusStopForTime(state.residents.busStop, "2026-05-10", 18, {
      reason: "hourly_tick",
      reducedMotion: false,
      timeZone: "UTC",
    });
    expect(state.residents.busStop.busPhase).toBe("bus_arriving");
    // On the very first simulation tick, bus must stage safely offscreen before advancing
    stepHdSimulation(state, 20, true);
    const scooter = state.traffic.find((v) => v.id === "w_spawn")!;
    const minGap = getHdVehicleHalfLength("hd_rider_scooter") + getHdVehicleHalfLength("hd_city_bus_closed");
    expect(Math.abs(state.residents.busStop.busX - scooter.x)).toBeGreaterThanOrEqual(minGap);
    runScenario120s(state, "bus-direct-reconcile", 120);
    expect(state.residents.busStop.busPhase).toBe("inactive");
    expect(state.residents.busStop.girlState).toBe("absent");
  });
});
