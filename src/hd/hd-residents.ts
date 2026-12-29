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

export const HD_BUS_STOP_ANCHOR = {
  shelterX: 2448,
  shelterY: 598,
  benchSeatX: 2426,
  benchSeatY: 564,
  boardX: 2448,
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

export type HdBusGirlState = "absent" | "waiting" | "boarding";
export type HdBusPhase = "inactive" | "bus_arriving" | "boarding" | "bus_departing";

export interface HdBusStopRuntime {
  residentId: "resident_bus_stop_girl";
  lastDate: string;
  lastHour: number;
  departedForDate: string | null;
  girlState: HdBusGirlState;
  girlPose: "phone" | "read" | "walk";
  girlX: number;
  girlY: number;
  poseTimerMs: number;
  busPhase: HdBusPhase;
  busX: number;
  busY: number;
  boardingWaitMs: number;
  animTimeMs: number;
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
): HdBusStopRuntime {
  const base: HdBusStopRuntime = {
    residentId: "resident_bus_stop_girl",
    lastDate: localDate,
    lastHour: localHour,
    departedForDate: null,
    girlState: "absent",
    girlPose: "phone",
    girlX: HD_BUS_STOP_ANCHOR.benchSeatX,
    girlY: HD_BUS_STOP_ANCHOR.benchSeatY,
    poseTimerMs: 0,
    busPhase: "inactive",
    busX: HD_BUS_BAY_LANE.spawnX,
    busY: HD_BUS_BAY_LANE.y,
    boardingWaitMs: 0,
    animTimeMs: 0,
  };
  return reconcileBusStopForTime(base, localDate, localHour, {
    isInitialLoad: true,
    reducedMotion,
  });
}

/**
 * Pure deterministic reconciliation for the permanent bus-stop resident & city bus.
 * - Before 06:00: absent
 * - 06:00-17:59: waiting at bench
 * - Transition crossing < 18 -> === 18 (same localDate, not initial load, not already departed):
 *   triggers bus arrival -> boarding -> departure sequence once per day.
 * - Reloading at/after 18:00 initializes her as absent without replaying departure.
 */
export function reconcileBusStopForTime(
  prev: HdBusStopRuntime,
  localDate: string,
  localHour: number,
  options: { isInitialLoad: boolean; reducedMotion: boolean },
): HdBusStopRuntime {
  const dateChanged = prev.lastDate !== localDate;
  const crossedTo18 =
    !options.isInitialLoad &&
    !dateChanged &&
    prev.lastHour < 18 &&
    localHour === 18 &&
    prev.departedForDate !== localDate;

  if (localHour < 6) {
    return {
      ...prev,
      lastDate: localDate,
      lastHour: localHour,
      departedForDate: null,
      girlState: "absent",
      girlPose: "phone",
      girlX: HD_BUS_STOP_ANCHOR.benchSeatX,
      girlY: HD_BUS_STOP_ANCHOR.benchSeatY,
      busPhase: "inactive",
      busX: HD_BUS_BAY_LANE.spawnX,
      boardingWaitMs: 0,
    };
  }

  if (localHour < 18) {
    return {
      ...prev,
      lastDate: localDate,
      lastHour: localHour,
      departedForDate: dateChanged ? null : prev.departedForDate === localDate ? null : prev.departedForDate,
      girlState: "waiting",
      girlPose: prev.girlState === "waiting" ? prev.girlPose : "phone",
      girlX: HD_BUS_STOP_ANCHOR.benchSeatX,
      girlY: HD_BUS_STOP_ANCHOR.benchSeatY,
      busPhase: "inactive",
      busX: HD_BUS_BAY_LANE.spawnX,
      boardingWaitMs: 0,
    };
  }

  // localHour === 18 or > 18
  if (crossedTo18 && !options.reducedMotion) {
    return {
      ...prev,
      lastDate: localDate,
      lastHour: localHour,
      departedForDate: localDate,
      girlState: "waiting",
      girlPose: "phone",
      girlX: HD_BUS_STOP_ANCHOR.benchSeatX,
      girlY: HD_BUS_STOP_ANCHOR.benchSeatY,
      busPhase: "bus_arriving",
      busX: HD_BUS_BAY_LANE.spawnX,
      busY: HD_BUS_BAY_LANE.y,
      boardingWaitMs: 0,
    };
  }

  // Already running a live departure sequence for today? Leave it undisturbed!
  if (
    !options.isInitialLoad &&
    !dateChanged &&
    localHour === 18 &&
    prev.departedForDate === localDate &&
    prev.busPhase !== "inactive"
  ) {
    return { ...prev, lastHour: localHour };
  }

  // Initial load at >= 18:00, skipped tab past 18:59, reduced-motion, or already departed
  return {
    ...prev,
    lastDate: localDate,
    lastHour: localHour,
    departedForDate: localDate,
    girlState: "absent",
    girlPose: "phone",
    girlX: HD_BUS_STOP_ANCHOR.benchSeatX,
    girlY: HD_BUS_STOP_ANCHOR.benchSeatY,
    busPhase: "inactive",
    busX: HD_BUS_BAY_LANE.spawnX,
    boardingWaitMs: 0,
  };
}

export function stepBusStopSequence(state: HdBusStopRuntime, dtMs: number): void {
  state.animTimeMs += dtMs;
  const dtSec = dtMs / 1000;

  if (state.busPhase === "inactive") {
    if (state.girlState === "waiting") {
      state.poseTimerMs += dtMs;
      if (state.poseTimerMs >= 5200) {
        state.poseTimerMs = 0;
        state.girlPose = state.girlPose === "phone" ? "read" : "phone";
      }
    }
    return;
  }

  if (state.busPhase === "bus_arriving") {
    const dist = state.busX - HD_BUS_BAY_LANE.stopX;
    const speed = dist < 120 ? Math.max(48, (dist / 120) * 165) : 165;
    state.busX -= speed * dtSec;
    if (state.busX <= HD_BUS_BAY_LANE.stopX) {
      state.busX = HD_BUS_BAY_LANE.stopX;
      state.busPhase = "boarding";
      state.girlState = "boarding";
      state.girlPose = "walk";
      state.boardingWaitMs = 0;
    }
    return;
  }

  if (state.busPhase === "boarding") {
    const dx = HD_BUS_STOP_ANCHOR.boardX - state.girlX;
    const dy = HD_BUS_STOP_ANCHOR.boardY - state.girlY;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      const step = Math.min(dist, 54 * dtSec);
      state.girlX += (dx / dist) * step;
      state.girlY += (dy / dist) * step;
      return;
    }
    state.girlX = HD_BUS_STOP_ANCHOR.boardX;
    state.girlY = HD_BUS_STOP_ANCHOR.boardY;
    state.boardingWaitMs += dtMs;
    if (state.boardingWaitMs >= 450) {
      state.girlState = "absent";
      state.busPhase = "bus_departing";
      state.boardingWaitMs = 0;
    }
    return;
  }

  if (state.busPhase === "bus_departing") {
    const traveled = HD_BUS_BAY_LANE.stopX - state.busX;
    const speed = traveled < 120 ? Math.max(58, (traveled / 120) * 180 + 58) : 190;
    state.busX -= speed * dtSec;
    if (state.busX <= HD_BUS_BAY_LANE.despawnX) {
      state.busX = HD_BUS_BAY_LANE.spawnX;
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
