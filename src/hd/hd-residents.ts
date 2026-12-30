import type { HdSpriteId } from "./hd-registry";

export type HdResidentId = "resident_cafe_owner" | "resident_bus_stop_girl";

export interface HdResidentDefinition {
  id: HdResidentId;
  displayName: string;
  role: "cafe_owner" | "bus_stop_commuter";
  homeX: number;
  homeY: number;
  activeStartHour: number;
  activeEndHour: number; // inclusive hour for cafe owner; exclusive departure hour for bus-stop girl
  contributionIndependent: true;
  sprites: readonly HdSpriteId[];
}

export type HdTimeTransitionReason =
  | "initial_load"
  | "hourly_tick"
  | "timezone_change"
  | "visibility_resume";

export const HD_BUS_STOP_ANCHOR = {
  shelterX: 2448,
  shelterY: 598,
  benchSeatX: 2436,
  benchSeatY: 572,
  boardX: 2373,
  boardY: 656,
} as const;

export const HD_BUS_BAY_LANE = {
  y: 746,
  stopX: 2448,
  spawnX: 2840,
  despawnX: -140,
  dir: -1 as const,
} as const;

export const HD_OWNER_ZONE = {
  minX: 954,
  maxX: 1018,
  counterY: 534,
  quietStandX: 1170,
  quietStandY: 584,
} as const;

export const HD_RESIDENT_DEFINITIONS: Readonly<Record<HdResidentId, HdResidentDefinition>> = {
  resident_cafe_owner: {
    id: "resident_cafe_owner",
    displayName: "Chủ quán Cà Phê Hẻm",
    role: "cafe_owner",
    homeX: 982,
    homeY: HD_OWNER_ZONE.counterY,
    activeStartHour: 6,
    activeEndHour: 22,
    contributionIndependent: true,
    sprites: ["hd_owner_pour", "hd_owner_wipe", "hd_owner_serve", "hd_owner_idle", "hd_owner_walk"],
  },
  resident_bus_stop_girl: {
    id: "resident_bus_stop_girl",
    displayName: "Cô gái trạm xe buýt",
    role: "bus_stop_commuter",
    homeX: HD_BUS_STOP_ANCHOR.benchSeatX,
    homeY: HD_BUS_STOP_ANCHOR.benchSeatY,
    activeStartHour: 6,
    activeEndHour: 18,
    contributionIndependent: true,
    sprites: ["hd_bus_girl_phone", "hd_bus_girl_read", "hd_bus_girl_walk"],
  },
};

export type HdOwnerAction = "pour" | "wipe" | "serve" | "idle" | "walk";

export interface HdCafeOwnerRuntime {
  residentId: "resident_cafe_owner";
  present: boolean;
  action: HdOwnerAction;
  x: number;
  y: number;
  targetX: number;
  facing: "left" | "right";
  actionTimerMs: number;
  actionDurationMs: number;
  animTimeMs: number;
}

export type HdBusGirlState = "absent" | "waiting" | "rising" | "boarding";
export type HdBusPhase = "inactive" | "bus_arriving" | "boarding" | "doors_closing" | "bus_departing";

export interface HdBusStopRuntime {
  residentId: "resident_bus_stop_girl";
  lastDate: string;
  lastHour: number;
  lastTimeZone: string;
  departedForDate: string | null;
  girlState: HdBusGirlState;
  girlPose: "phone" | "read" | "walk";
  girlX: number;
  girlY: number;
  poseTimerMs: number;
  riseProgressMs: number;
  busPhase: HdBusPhase;
  busX: number;
  busY: number;
  busSpeedPxPerSec: number;
  busAnimTimeMs: number;
  busSpawnValidated: boolean;
  boardingWaitMs: number;
  animTimeMs: number;
}

const BUS_HALF_LENGTH = 98;
const BUS_SPAWN_CLEARANCE_MARGIN = 32;

/**
 * Computes a collision-safe offscreen westbound spawn X for the city bus so its
 * bumper never overlaps any active westbound vehicle (at or past x=2780) when
 * the 18:00 departure sequence begins. Always returns >= HD_BUS_BAY_LANE.spawnX (2840).
 */
export function computeSafeBusSpawnX(
  westVehicles: ReadonlyArray<{ x: number; halfLength: number }>,
  margin = BUS_SPAWN_CLEARANCE_MARGIN,
): number {
  let spawnX: number = HD_BUS_BAY_LANE.spawnX;
  const sorted = [...westVehicles].sort((a, b) => a.x - b.x);
  for (const v of sorted) {
    const requiredGap = BUS_HALF_LENGTH + v.halfLength + margin;
    if (v.x >= spawnX - requiredGap) {
      spawnX = Math.max(spawnX, v.x + requiredGap);
    }
  }
  return spawnX;
}

export function isCafeOwnerScheduled(localHour: number): boolean {
  return localHour >= 6 && localHour <= 22;
}

export function createInitialCafeOwner(localHour: number, cafeOpen: boolean): HdCafeOwnerRuntime {
  const present = isCafeOwnerScheduled(localHour);
  return {
    residentId: "resident_cafe_owner",
    present,
    action: cafeOpen ? "pour" : "idle",
    x: cafeOpen ? 982 : HD_OWNER_ZONE.quietStandX,
    y: cafeOpen ? HD_OWNER_ZONE.counterY : HD_OWNER_ZONE.quietStandY,
    targetX: 982,
    facing: "right",
    actionTimerMs: 0,
    actionDurationMs: 3600,
    animTimeMs: 0,
  };
}

export function createInitialBusStopRuntime(
  localDate: string,
  localHour: number,
  reducedMotion: boolean,
  timeZone = "UTC",
): HdBusStopRuntime {
  const base: HdBusStopRuntime = {
    residentId: "resident_bus_stop_girl",
    lastDate: localDate,
    lastHour: localHour,
    lastTimeZone: timeZone,
    departedForDate: null,
    girlState: "absent",
    girlPose: "phone",
    girlX: HD_BUS_STOP_ANCHOR.benchSeatX,
    girlY: HD_BUS_STOP_ANCHOR.benchSeatY,
    poseTimerMs: 0,
    riseProgressMs: 0,
    busPhase: "inactive",
    busX: HD_BUS_BAY_LANE.spawnX,
    busY: HD_BUS_BAY_LANE.y,
    busSpeedPxPerSec: 0,
    busAnimTimeMs: 0,
    busSpawnValidated: true,
    boardingWaitMs: 0,
    animTimeMs: 0,
  };
  return reconcileBusStopForTime(base, localDate, localHour, {
    isInitialLoad: true,
    reason: "initial_load",
    timeZone,
    reducedMotion,
  });
}

/**
 * Pure deterministic reconciliation for the permanent bus-stop resident & city bus.
 * Distinguishes initial_load, hourly_tick, timezone_change, and visibility_resume:
 * - Before 06:00: absent
 * - 06:00-17:59: waiting at bench (UNLESS departedForDate === localDate on the same date
 *   and same timezone, preventing duplicate departures after backward clock adjustments)
 * - Live departure triggers strictly on reason === "hourly_tick" when crossing < 18 -> === 18
 *   on the same localDate and timeZone without reduced motion.
 * - Initial load or timezone change at/after 18:00 reconciles directly to absent with no replay.
 */
export function reconcileBusStopForTime(
  prev: HdBusStopRuntime,
  localDate: string,
  localHour: number,
  options: {
    isInitialLoad?: boolean;
    reducedMotion: boolean;
    reason?: HdTimeTransitionReason;
    timeZone?: string;
    westVehicles?: ReadonlyArray<{ x: number; halfLength: number }>;
  },
): HdBusStopRuntime {
  const reason: HdTimeTransitionReason =
    options.reason ?? (options.isInitialLoad ? "initial_load" : "hourly_tick");
  const timeZone = options.timeZone ?? prev.lastTimeZone;
  const dateChanged = prev.lastDate !== localDate;
  const timeZoneChanged = prev.lastTimeZone !== timeZone;
  const shouldClearDeparture = dateChanged || timeZoneChanged;
  const nextDepartedForDate = shouldClearDeparture ? null : prev.departedForDate;

  const crossedTo18 =
    reason === "hourly_tick" &&
    !dateChanged &&
    !timeZoneChanged &&
    prev.lastHour < 18 &&
    localHour === 18 &&
    prev.departedForDate !== localDate;

  if (localHour < 6) {
    return {
      ...prev,
      lastDate: localDate,
      lastHour: localHour,
      lastTimeZone: timeZone,
      departedForDate: nextDepartedForDate,
      girlState: "absent",
      girlPose: "phone",
      girlX: HD_BUS_STOP_ANCHOR.benchSeatX,
      girlY: HD_BUS_STOP_ANCHOR.benchSeatY,
      riseProgressMs: 0,
      busPhase: "inactive",
      busX: HD_BUS_BAY_LANE.spawnX,
      boardingWaitMs: 0,
    };
  }

  if (localHour < 18) {
    if (nextDepartedForDate === localDate) {
      // Same date & same timezone backward clock drift after already departing today:
      // NEVER clear departedForDate or re-seat her to replay 18:00.
      return {
        ...prev,
        lastDate: localDate,
        lastHour: localHour,
        lastTimeZone: timeZone,
        departedForDate: nextDepartedForDate,
        girlState: "absent",
        girlPose: "phone",
        girlX: HD_BUS_STOP_ANCHOR.benchSeatX,
        girlY: HD_BUS_STOP_ANCHOR.benchSeatY,
        riseProgressMs: 0,
        busPhase: "inactive",
        busX: HD_BUS_BAY_LANE.spawnX,
        boardingWaitMs: 0,
      };
    }

    return {
      ...prev,
      lastDate: localDate,
      lastHour: localHour,
      lastTimeZone: timeZone,
      departedForDate: nextDepartedForDate,
      girlState: "waiting",
      girlPose: prev.girlState === "waiting" ? prev.girlPose : "phone",
      girlX: HD_BUS_STOP_ANCHOR.benchSeatX,
      girlY: HD_BUS_STOP_ANCHOR.benchSeatY,
      riseProgressMs: 0,
      busPhase: "inactive",
      busX: HD_BUS_BAY_LANE.spawnX,
      boardingWaitMs: 0,
    };
  }

  // localHour === 18 or > 18
  if (crossedTo18 && !options.reducedMotion) {
    const safeBusX = options.westVehicles
      ? computeSafeBusSpawnX(options.westVehicles)
      : HD_BUS_BAY_LANE.spawnX;
    return {
      ...prev,
      lastDate: localDate,
      lastHour: localHour,
      lastTimeZone: timeZone,
      departedForDate: localDate,
      girlState: "waiting",
      girlPose: "phone",
      girlX: HD_BUS_STOP_ANCHOR.benchSeatX,
      girlY: HD_BUS_STOP_ANCHOR.benchSeatY,
      riseProgressMs: 0,
      busPhase: "bus_arriving",
      busX: safeBusX,
      busY: HD_BUS_BAY_LANE.y,
      busSpeedPxPerSec: 0,
      busAnimTimeMs: 0,
      busSpawnValidated: Boolean(options.westVehicles),
      boardingWaitMs: 0,
    };
  }

  // Already running a live departure sequence for today? Leave it undisturbed!
  if (
    reason !== "initial_load" &&
    reason !== "timezone_change" &&
    !dateChanged &&
    !timeZoneChanged &&
    localHour === 18 &&
    prev.departedForDate === localDate &&
    prev.busPhase !== "inactive"
  ) {
    return { ...prev, lastHour: localHour, lastTimeZone: timeZone };
  }

  // Initial load at >= 18:00, manual timezone change, skipped tab past 18:59, reduced-motion, or already departed
  return {
    ...prev,
    lastDate: localDate,
    lastHour: localHour,
    lastTimeZone: timeZone,
    departedForDate: localDate,
    girlState: "absent",
    girlPose: "phone",
    girlX: HD_BUS_STOP_ANCHOR.benchSeatX,
    girlY: HD_BUS_STOP_ANCHOR.benchSeatY,
    riseProgressMs: 0,
    busPhase: "inactive",
    busX: HD_BUS_BAY_LANE.spawnX,
    boardingWaitMs: 0,
  };
}

const RISE_DURATION_MS = 260;
const STAND_FRONT_Y = HD_BUS_STOP_ANCHOR.benchSeatY + 28; // 600, standing cleanly on sidewalk in front of bench
const DOOR_PAUSE_MS = 220;
const DOORS_CLOSING_MS = 340;

export function stepBusStopSequence(
  state: HdBusStopRuntime,
  dtMs: number,
  leadWestVehicle?: { x: number; halfLength: number; speedPxPerSec: number } | null,
): void {
  state.animTimeMs += dtMs;
  const dtSec = dtMs / 1000;

  if (state.busPhase === "inactive") {
    state.busSpeedPxPerSec = 0;
    if (state.girlState === "waiting") {
      state.poseTimerMs += dtMs;
      if (state.poseTimerMs >= 5200) {
        state.poseTimerMs = 0;
        state.girlPose = state.girlPose === "phone" ? "read" : "phone";
      }
    }
    return;
  }

  const busHalfLength = 98;
  const clearanceToLead = (baseSpeed: number): number => {
    if (!leadWestVehicle || state.busX <= leadWestVehicle.x) return baseSpeed;
    const hardGap = busHalfLength + leadWestVehicle.halfLength + 32;
    const safeGap = hardGap + 64;
    const gap = state.busX - leadWestVehicle.x;
    if (gap <= hardGap) return 0;
    if (gap < safeGap) return Math.min(baseSpeed, leadWestVehicle.speedPxPerSec);
    return baseSpeed;
  };

  if (state.busPhase === "bus_arriving") {
    const dist = state.busX - HD_BUS_BAY_LANE.stopX;
    const baseSpeed = dist < 120 ? Math.max(48, (dist / 120) * 165) : 165;
    let speed = clearanceToLead(baseSpeed);
    let stepDist = Math.min(dist, speed * dtSec);
    if (leadWestVehicle && state.busX > leadWestVehicle.x) {
      const hardGap = busHalfLength + leadWestVehicle.halfLength + 32;
      const maxAdvance = Math.max(0, state.busX - leadWestVehicle.x - hardGap);
      if (stepDist > maxAdvance) {
        stepDist = maxAdvance;
        speed = dtSec > 0 ? stepDist / dtSec : 0;
      }
    }
    state.busX -= stepDist;
    state.busSpeedPxPerSec = speed;
    if (stepDist > 0.001) {
      state.busAnimTimeMs += dtMs * (speed / 165);
    }
    if (state.busX <= HD_BUS_BAY_LANE.stopX + 0.01) {
      state.busX = HD_BUS_BAY_LANE.stopX;
      state.busSpeedPxPerSec = 0;
      state.busPhase = "boarding";
      state.girlState = "rising";
      state.girlPose = "walk";
      state.riseProgressMs = 0;
      state.boardingWaitMs = 0;
    }
    return;
  }

  if (state.busPhase === "boarding") {
    state.busSpeedPxPerSec = 0;
    if (state.girlState === "rising") {
      state.riseProgressMs = Math.min(RISE_DURATION_MS, state.riseProgressMs + dtMs);
      const t = state.riseProgressMs / RISE_DURATION_MS;
      state.girlX = HD_BUS_STOP_ANCHOR.benchSeatX;
      state.girlY = HD_BUS_STOP_ANCHOR.benchSeatY + (STAND_FRONT_Y - HD_BUS_STOP_ANCHOR.benchSeatY) * t;
      if (state.riseProgressMs >= RISE_DURATION_MS) {
        state.girlState = "boarding";
        state.girlY = STAND_FRONT_Y;
      }
      return;
    }

    const dx = HD_BUS_STOP_ANCHOR.boardX - state.girlX;
    const dy = HD_BUS_STOP_ANCHOR.boardY - state.girlY;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      const step = Math.min(dist, 56 * dtSec);
      state.girlX += (dx / dist) * step;
      state.girlY += (dy / dist) * step;
      return;
    }
    state.girlX = HD_BUS_STOP_ANCHOR.boardX;
    state.girlY = HD_BUS_STOP_ANCHOR.boardY;
    state.boardingWaitMs += dtMs;
    if (state.boardingWaitMs >= DOOR_PAUSE_MS) {
      state.girlState = "absent";
      state.busPhase = "doors_closing";
      state.boardingWaitMs = 0;
    }
    return;
  }

  if (state.busPhase === "doors_closing") {
    state.busSpeedPxPerSec = 0;
    state.boardingWaitMs += dtMs;
    if (state.boardingWaitMs >= DOORS_CLOSING_MS) {
      state.busPhase = "bus_departing";
      state.boardingWaitMs = 0;
    }
    return;
  }

  if (state.busPhase === "bus_departing") {
    const traveled = HD_BUS_BAY_LANE.stopX - state.busX;
    const baseSpeed = traveled < 120 ? Math.max(58, (traveled / 120) * 180 + 58) : 190;
    let speed = clearanceToLead(baseSpeed);
    let stepDist = speed * dtSec;
    if (leadWestVehicle && state.busX > leadWestVehicle.x) {
      const hardGap = busHalfLength + leadWestVehicle.halfLength + 32;
      const maxAdvance = Math.max(0, state.busX - leadWestVehicle.x - hardGap);
      if (stepDist > maxAdvance) {
        stepDist = maxAdvance;
        speed = dtSec > 0 ? stepDist / dtSec : 0;
      }
    }
    state.busX -= stepDist;
    state.busSpeedPxPerSec = speed;
    if (stepDist > 0.001) {
      state.busAnimTimeMs += dtMs * (speed / 165);
    }
    if (state.busX <= HD_BUS_BAY_LANE.despawnX) {
      state.busX = HD_BUS_BAY_LANE.spawnX;
      state.busSpeedPxPerSec = 0;
      state.busPhase = "inactive";
    }
  }
}

const OWNER_SEQUENCE: ReadonlyArray<{ action: HdOwnerAction; durationMs: number }> = [
  { action: "pour", durationMs: 3600 },
  { action: "wipe", durationMs: 2800 },
  { action: "walk", durationMs: 1800 },
  { action: "serve", durationMs: 3000 },
  { action: "idle", durationMs: 2400 },
  { action: "walk", durationMs: 1800 },
];

export function stepCafeOwnerResident(
  owner: HdCafeOwnerRuntime,
  cafeOpen: boolean,
  dtMs: number,
): void {
  owner.animTimeMs += dtMs;
  if (!owner.present) return;

  if (!cafeOpen) {
    owner.action = "idle";
    owner.x = HD_OWNER_ZONE.quietStandX;
    owner.y = HD_OWNER_ZONE.quietStandY;
    owner.facing = "left";
    return;
  }

  owner.y = HD_OWNER_ZONE.counterY;
  owner.actionTimerMs += dtMs;

  if (owner.action === "walk") {
    const dx = owner.targetX - owner.x;
    if (Math.abs(dx) > 1.5) {
      const dir = dx > 0 ? 1 : -1;
      owner.facing = dir > 0 ? "right" : "left";
      owner.x += dir * Math.min(Math.abs(dx), 26 * (dtMs / 1000));
    }
  }

  if (owner.actionTimerMs >= owner.actionDurationMs) {
    owner.actionTimerMs = 0;
    const idx = Math.floor(owner.animTimeMs / 1800) % OWNER_SEQUENCE.length;
    const next = OWNER_SEQUENCE[idx]!;
    owner.action = next.action;
    owner.actionDurationMs = next.durationMs;
    if (next.action === "walk") {
      owner.targetX = owner.x > 986 ? HD_OWNER_ZONE.minX : HD_OWNER_ZONE.maxX;
      owner.facing = owner.targetX >= owner.x ? "right" : "left";
    } else if (next.action === "pour") {
      owner.facing = "right";
    } else if (next.action === "serve") {
      owner.facing = "left";
    }
  }
}

export function getOwnerSpriteId(action: HdOwnerAction): HdSpriteId {
  switch (action) {
    case "pour":
      return "hd_owner_pour";
    case "wipe":
      return "hd_owner_wipe";
    case "serve":
      return "hd_owner_serve";
    case "walk":
      return "hd_owner_walk";
    default:
      return "hd_owner_idle";
  }
}

export function getBusGirlSpriteId(pose: HdBusStopRuntime["girlPose"]): HdSpriteId {
  switch (pose) {
    case "read":
      return "hd_bus_girl_read";
    case "walk":
      return "hd_bus_girl_walk";
    default:
      return "hd_bus_girl_phone";
  }
}
