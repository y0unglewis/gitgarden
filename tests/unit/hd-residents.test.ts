import { describe, expect, it } from "vitest";
import { DEMO_FIXTURE_MAP } from "@/domain/activity/fixtures";
import {
  createInitialBusStopRuntime,
  HD_BUS_BAY_LANE,
  HD_RESIDENT_DEFINITIONS,
  reconcileBusStopForTime,
  stepBusStopSequence,
} from "@/hd/hd-residents";
import { HD_SIDEWALK_MAX_Y } from "@/hd/hd-registry";
import { buildHdCafeScene } from "@/hd/hd-scene";
import { createInitialHdSimulation, reconcileHdSimulationTime, stepHdSimulation } from "@/hd/hd-simulation";

describe("Phase 2.1B Persistent Resident Architecture & Bus-Stop Schedule", () => {
  it("keeps resident definitions stable and contribution-independent", () => {
    expect(HD_RESIDENT_DEFINITIONS.resident_cafe_owner.contributionIndependent).toBe(true);
    expect(HD_RESIDENT_DEFINITIONS.resident_bus_stop_girl.contributionIndependent).toBe(true);

    const quietScene = buildHdCafeScene(DEMO_FIXTURE_MAP["no-activity"], { calendarDate: "2026-05-10" });
    const highScene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], { calendarDate: "2026-05-10" });

    const quietSim = createInitialHdSimulation(quietScene, { localDate: "2026-05-10", localHour: 12 });
    const highSim = createInitialHdSimulation(highScene, { localDate: "2026-05-10", localHour: 12 });

    expect(quietSim.residents.cafeOwner.present).toBe(true);
    expect(highSim.residents.cafeOwner.present).toBe(true);
    expect(quietSim.residents.busStop.girlState).toBe("waiting");
    expect(highSim.residents.busStop.girlState).toBe("waiting");
    expect(quietSim.residents.cafeOwner.residentId).toBe(highSim.residents.cafeOwner.residentId);
  });

  it("handles full daily bus-stop schedule: absent <06:00, waiting 06:00-17:59, absent >=18:00 on load", () => {
    expect(createInitialBusStopRuntime("2026-05-10", 5, false).girlState).toBe("absent");
    expect(createInitialBusStopRuntime("2026-05-10", 6, false).girlState).toBe("waiting");
    expect(createInitialBusStopRuntime("2026-05-10", 17, false).girlState).toBe("waiting");

    // Initial load at 18:00 or 19:30 initializes absent with NO departure replay
    const loadAt18 = createInitialBusStopRuntime("2026-05-10", 18, false);
    expect(loadAt18.girlState).toBe("absent");
    expect(loadAt18.busPhase).toBe("inactive");

    const loadAt21 = createInitialBusStopRuntime("2026-05-10", 21, false);
    expect(loadAt21.girlState).toBe("absent");
    expect(loadAt21.busPhase).toBe("inactive");
  });

  it("triggers 17:59 -> 18:00 bus arrival, rising, boarding, doors closing, departure, and prevents duplicate departures", () => {
    let state = createInitialBusStopRuntime("2026-05-10", 17, false, "Asia/Ho_Chi_Minh");
    expect(state.girlState).toBe("waiting");

    // Natural hourly tick crossing into 18:00 -> bus arrives
    state = reconcileBusStopForTime(state, "2026-05-10", 18, {
      reason: "hourly_tick",
      timeZone: "Asia/Ho_Chi_Minh",
      reducedMotion: false,
    });
    expect(state.busPhase).toBe("bus_arriving");
    expect(state.departedForDate).toBe("2026-05-10");

    // Duplicate reconciliation at 18:00 must NOT restart bus or spawn a duplicate
    const busXBefore = state.busX;
    state = reconcileBusStopForTime(state, "2026-05-10", 18, {
      reason: "visibility_resume",
      timeZone: "Asia/Ho_Chi_Minh",
      reducedMotion: false,
    });
    expect(state.busX).toBe(busXBefore);

    // Advance until bus stops -> rising begins with open doors
    let ticks = 0;
    while (state.busPhase === "bus_arriving" && ticks++ < 200) {
      stepBusStopSequence(state, 50);
    }
    expect(state.busPhase).toBe("boarding");
    expect(state.girlState).toBe("rising");
    expect(state.busX).toBe(HD_BUS_BAY_LANE.stopX);

    // Girl rises from bench and walks safely on sidewalk (<= HD_SIDEWALK_MAX_Y) to front door
    ticks = 0;
    let sawWalkingState = false;
    while (state.busPhase === "boarding" && ticks++ < 200) {
      stepBusStopSequence(state, 50);
      if (state.girlState === "boarding") sawWalkingState = true;
      expect(state.girlY).toBeLessThanOrEqual(HD_SIDEWALK_MAX_Y);
    }
    expect(sawWalkingState).toBe(true);
    expect(state.girlX).toBe(2373);
    expect(state.girlY).toBe(656);
    expect(state.girlState).toBe("absent");
    expect(state.busPhase).toBe("doors_closing");

    // Doors finish closing before bus accelerates away
    ticks = 0;
    while (state.busPhase === "doors_closing" && ticks++ < 50) {
      stepBusStopSequence(state, 50);
    }
    expect(state.busPhase).toBe("bus_departing");

    // Bus departs cleanly past despawnX -> inactive
    ticks = 0;
    while (state.busPhase === "bus_departing" && ticks++ < 600) {
      stepBusStopSequence(state, 50);
    }
    expect(state.busPhase).toBe("inactive");
    expect(state.girlState).toBe("absent");

    // Re-checking 18:00 again after completion does NOT replay departure
    state = reconcileBusStopForTime(state, "2026-05-10", 18, {
      reason: "hourly_tick",
      timeZone: "Asia/Ho_Chi_Minh",
      reducedMotion: false,
    });
    expect(state.busPhase).toBe("inactive");
    expect(state.girlState).toBe("absent");

    // Backward clock drift on the SAME date and SAME timezone MUST NOT clear departedForDate or replay
    state = reconcileBusStopForTime(state, "2026-05-10", 17, {
      reason: "hourly_tick",
      timeZone: "Asia/Ho_Chi_Minh",
      reducedMotion: false,
    });
    expect(state.departedForDate).toBe("2026-05-10");
    expect(state.girlState).toBe("absent");
    expect(state.busPhase).toBe("inactive");

    // Crossing back forward to 18:00 on same date/timezone still does NOT replay departure
    state = reconcileBusStopForTime(state, "2026-05-10", 18, {
      reason: "hourly_tick",
      timeZone: "Asia/Ho_Chi_Minh",
      reducedMotion: false,
    });
    expect(state.busPhase).toBe("inactive");
    expect(state.girlState).toBe("absent");
  });

  it("distinguishes manual timezone changes and visibility resume from live hourly departure ticks", () => {
    // Manual timezone change landing directly on 18:00 -> absent immediately, NO bus replay
    let state = createInitialBusStopRuntime("2026-05-10", 15, false, "UTC");
    state = reconcileBusStopForTime(state, "2026-05-10", 18, {
      reason: "timezone_change",
      timeZone: "Asia/Ho_Chi_Minh",
      reducedMotion: false,
    });
    expect(state.girlState).toBe("absent");
    expect(state.busPhase).toBe("inactive");
    expect(state.lastTimeZone).toBe("Asia/Ho_Chi_Minh");

    // Manual timezone change moving from 19:00 back to 10:00 same date -> resets cleanly to waiting
    state = createInitialBusStopRuntime("2026-05-10", 19, false, "Asia/Tokyo");
    expect(state.girlState).toBe("absent");
    state = reconcileBusStopForTime(state, "2026-05-10", 10, {
      reason: "timezone_change",
      timeZone: "America/Los_Angeles",
      reducedMotion: false,
    });
    expect(state.girlState).toBe("waiting");
    expect(state.departedForDate).toBeNull();

    // Resuming an inactive tab across 18:00 reconciles cleanly to absent without replaying boarding
    let resumed = createInitialBusStopRuntime("2026-05-10", 17, false, "UTC");
    resumed = reconcileBusStopForTime(resumed, "2026-05-10", 18, {
      reason: "visibility_resume",
      timeZone: "UTC",
      reducedMotion: false,
    });
    expect(resumed.girlState).toBe("absent");
    expect(resumed.busPhase).toBe("inactive");
  });

  it("reconciles across midnight, timezone jumps, and reduced-motion without resetting simulation", () => {
    const scene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], { calendarDate: "2026-05-10" });
    const sim = createInitialHdSimulation(scene, {
      localDate: "2026-05-10",
      localHour: 17,
      timeZone: "UTC",
    });
    stepHdSimulation(sim, 200, true);
    const elapsedBefore = sim.elapsedMs;
    const npcCountBefore = sim.npcs.length;

    // Reduced motion crossing to 18:00 jumps cleanly to absent (no live bus animation)
    reconcileHdSimulationTime(sim, scene, "2026-05-10", 18, {
      reason: "hourly_tick",
      timeZone: "UTC",
      reducedMotion: true,
    });
    expect(sim.residents.busStop.girlState).toBe("absent");
    expect(sim.residents.busStop.busPhase).toBe("inactive");
    expect(sim.elapsedMs).toBe(elapsedBefore);
    expect(sim.npcs.length).toBe(npcCountBefore);

    // Crossing midnight to next day 06:00 brings bus-stop girl back cleanly
    reconcileHdSimulationTime(sim, scene, "2026-05-11", 6, {
      reason: "hourly_tick",
      timeZone: "UTC",
      reducedMotion: false,
    });
    expect(sim.residents.busStop.girlState).toBe("waiting");
    expect(sim.residents.busStop.lastDate).toBe("2026-05-11");
    expect(sim.residents.cafeOwner.present).toBe(true);

    // Timezone jump back to 04:00 hides both scheduled residents cleanly
    reconcileHdSimulationTime(sim, scene, "2026-05-11", 4, {
      reason: "timezone_change",
      timeZone: "America/New_York",
      reducedMotion: false,
    });
    expect(sim.residents.busStop.girlState).toBe("absent");
    expect(sim.residents.cafeOwner.present).toBe(false);
  });
});
