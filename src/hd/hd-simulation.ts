import { createRng } from "@/engine/prng";
import { getHdSpriteMeta, HD_SIDEWALK_MAX_Y, HD_WORLD_WIDTH, type HdSpriteId } from "./hd-registry";
import {
  HD_ROAD_LANES,
  HD_WALKER_LANE_Y,
  type HdSceneEntity,
  type HdSceneModel,
} from "./hd-scene";
import {
  createInitialBusStopRuntime,
  createInitialCafeOwner,
  getBusGirlSpriteId,
  getOwnerSpriteId,
  HD_BUS_STOP_ANCHOR,
  isCafeOwnerScheduled,
  reconcileBusStopForTime,
  stepBusStopSequence,
  stepCafeOwnerResident,
  type HdBusStopRuntime,
  type HdCafeOwnerRuntime,
  type HdTimeTransitionReason,
} from "./hd-residents";

export const HD_SIMULATION_CAPS = {
  FIXED_STEP_MS: 20,
  MAX_DT_MS: 100,
  MAX_STEPS_PER_FRAME: 5,
  SAFE_VEHICLE_FOLLOW_GAP: 168,
  HARD_VEHICLE_STOP_GAP: 120,
  BUS_CLEARANCE_GAP: 162,
  MAX_TRAFFIC: 3,
  MAX_PETALS: 8,
} as const;

export const HD_STUDENT_WARDROBE_POOL: readonly HdSpriteId[] = [
  "hd_wardrobe_blue_polo",
  "hd_wardrobe_windbreaker",
  "hd_wardrobe_hoodie",
  "hd_wardrobe_tshirt_skirt",
  "hd_wardrobe_varsity",
  "hd_wardrobe_white_shirt",
  "hd_student_boy_walk",
] as const;

export const HD_LOCAL_WARDROBE_POOL: readonly HdSpriteId[] = [
  "hd_wardrobe_market_adult",
  "hd_wardrobe_casual_man",
  "hd_pedestrian_walk",
] as const;

export interface HdNpcActor {
  id: string;
  role: "seated_customer" | "student" | "pedestrian";
  spriteId: HdSpriteId;
  x: number;
  y: number;
  facing: "left" | "right";
  speedPxPerSec: number;
  walking: boolean;
  animTimeMs: number;
  minX?: number;
  maxX?: number;
}

export interface HdTrafficActor {
  id: string;
  spriteId: HdSpriteId;
  lane: "west" | "east";
  x: number;
  y: number;
  speedPxPerSec: number;
  animTimeMs: number;
}

export interface HdAnimalActor {
  id: string;
  species: "dog" | "cat";
  spriteId: HdSpriteId;
  x: number;
  y: number;
  dir: 1 | -1;
  speedPxPerSec: number;
  animTimeMs: number;
}

export interface HdPetalParticle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  lifeMs: number;
  maxLifeMs: number;
}

export interface HdResidentsRuntime {
  cafeOwner: HdCafeOwnerRuntime;
  busStop: HdBusStopRuntime;
}

export interface HdSimulationState {
  elapsedMs: number;
  accumulatorMs: number;
  rngState: number;
  /** Persistent contribution-independent residents */
  residents: HdResidentsRuntime;
  /** Procedurally generated contribution-driven population */
  npcs: HdNpcActor[];
  traffic: HdTrafficActor[];
  animals: HdAnimalActor[];
  petals: HdPetalParticle[];
  nextSeq: number;
}

function frameFor(spriteId: HdSpriteId, animTimeMs: number): number {
  const meta = getHdSpriteMeta(spriteId);
  if (!meta.animation) return 0;
  return Math.floor(Math.max(0, animTimeMs) / meta.animation.frameDurationMs) % meta.animation.frames;
}

/**
 * Deterministically assigns diverse wardrobes so adjacent walkers avoid repeating
 * the exact same outfit while staying stable for the entire local calendar day.
 */
export function assignDeterministicWardrobes(
  count: number,
  pool: readonly HdSpriteId[],
  rng: ReturnType<typeof createRng>,
): HdSpriteId[] {
  const deck = [...pool];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const tmp = deck[i]!;
    deck[i] = deck[j]!;
    deck[j] = tmp;
  }
  const assigned: HdSpriteId[] = [];
  for (let i = 0; i < count; i++) {
    let pick = deck[i % deck.length]!;
    if (i > 0 && assigned[i - 1] === pick && deck.length > 1) {
      pick = deck[(i + 1) % deck.length]!;
    }
    assigned.push(pick);
  }
  return assigned;
}

export function createInitialHdSimulation(
  scene: HdSceneModel,
  timeOptions: { localDate?: string; localHour?: number; timeZone?: string; reducedMotion?: boolean } = {},
): HdSimulationState {
  const rng = createRng(scene.seeds.populationSeed);
  const localDate = timeOptions.localDate ?? "2026-05-10";
  const localHour = timeOptions.localHour ?? 12;
  const timeZone = timeOptions.timeZone ?? "UTC";
  const reducedMotion = timeOptions.reducedMotion ?? false;

  const residents: HdResidentsRuntime = {
    cafeOwner: createInitialCafeOwner(localHour, scene.cafeOpen),
    busStop: createInitialBusStopRuntime(localDate, localHour, reducedMotion, timeZone),
  };

  const npcs: HdNpcActor[] = [];
  let seq = 1;

  // Seated café customers strictly from occupied seats (each owns its baked stool)
  const occupiedSeats = scene.seats.filter((s) => s.occupied && s.occupantSpriteId);
  for (let i = 0; i < occupiedSeats.length; i++) {
    const seat = occupiedSeats[i]!;
    npcs.push({
      id: `hd_cust_${seq++}`,
      role: "seated_customer",
      spriteId: seat.occupantSpriteId!,
      x: seat.x,
      y: seat.y,
      facing: seat.facing,
      speedPxPerSec: 0,
      walking: false,
      animTimeMs: i * 310,
    });
  }

  // Standing student chatting near HCMUTE campus entrance (low+)
  if (scene.activityTier !== "quiet") {
    npcs.push({
      id: `hd_student_idle_${seq++}`,
      role: "student",
      spriteId: "hd_student_girl_idle",
      x: 1916,
      y: 604,
      facing: "right",
      speedPxPerSec: 0,
      walking: false,
      animTimeMs: 240,
    });
  }

  // Procedural diverse sidewalk walkers strictly on unobstructed promenade lanes (y=642..648)
  const walkerCount =
    scene.activityTier === "quiet"
      ? 2
      : scene.activityTier === "low"
        ? 4
        : scene.activityTier === "medium"
          ? 7
          : 10;

  const mixedPool: HdSpriteId[] = [
    ...HD_STUDENT_WARDROBE_POOL,
    ...HD_LOCAL_WARDROBE_POOL,
  ];
  const wardrobes = assignDeterministicWardrobes(walkerCount, mixedPool, rng);

  for (let i = 0; i < walkerCount; i++) {
    const spriteId = wardrobes[i]!;
    const isLocal = HD_LOCAL_WARDROBE_POOL.includes(spriteId);
    const goingRight = i % 2 === 0;
    const baseSpacing = Math.floor(HD_WORLD_WIDTH / Math.max(1, walkerCount));
    const startX = (140 + i * baseSpacing + rng.int(-36, 36)) % (HD_WORLD_WIDTH - 120);
    npcs.push({
      id: `hd_walker_${seq++}`,
      role: isLocal ? "pedestrian" : "student",
      spriteId,
      x: startX,
      y: goingRight ? HD_WALKER_LANE_Y.east : HD_WALKER_LANE_Y.west,
      facing: goingRight ? "right" : "left",
      speedPxPerSec: rng.int(34, 48),
      walking: true,
      animTimeMs: i * 190,
      minX: isLocal ? undefined : undefined,
      maxX: undefined,
    });
  }

  // Road traffic riders (scooter & delivery motorbikes)
  const traffic: HdTrafficActor[] = [];
  if (scene.activityTier !== "quiet") {
    traffic.push({
      id: `hd_traffic_${seq++}`,
      spriteId: "hd_rider_scooter",
      lane: "east",
      x: 820,
      y: HD_ROAD_LANES.east.y,
      speedPxPerSec: 80,
      animTimeMs: 0,
    });
  }
  if (scene.activityTier === "medium" || scene.activityTier === "high") {
    traffic.push({
      id: `hd_traffic_${seq++}`,
      spriteId: "hd_rider_delivery",
      lane: "west",
      x: 1620,
      y: HD_ROAD_LANES.west.y,
      speedPxPerSec: 84,
      animTimeMs: 90,
    });
  }
  if (scene.activityTier === "high") {
    traffic.push({
      id: `hd_traffic_${seq++}`,
      spriteId: "hd_rider_scooter",
      lane: "east",
      x: 1960,
      y: HD_ROAD_LANES.east.y,
      speedPxPerSec: 76,
      animTimeMs: 40,
    });
  }

  // Neighborhood animals always alive even on zero-contribution days
  const animals: HdAnimalActor[] = [
    {
      id: "hd_animal_dog_cafe",
      species: "dog",
      spriteId: "hd_sleeping_dog",
      x: 1020,
      y: 626,
      dir: 1,
      speedPxPerSec: 0,
      animTimeMs: 0,
    },
    {
      id: "hd_animal_cat_walk",
      species: "cat",
      spriteId: "hd_calico_cat",
      x: 768,
      y: 604,
      dir: 1,
      speedPxPerSec: 18,
      animTimeMs: 140,
    },
    {
      id: "hd_animal_cat_komorebi",
      species: "cat",
      spriteId: "hd_cat_bench",
      x: 206,
      y: 602,
      dir: 1,
      speedPxPerSec: 0,
      animTimeMs: 280,
    },
    {
      id: "hd_animal_dog_repair",
      species: "dog",
      spriteId: "hd_dog_shaded",
      x: 1510,
      y: 604,
      dir: 1,
      speedPxPerSec: 0,
      animTimeMs: 420,
    },
  ];

  // Falling bougainvillea petals drifting around Komorebi & Cà Phê Hẻm
  const petals: HdPetalParticle[] = Array.from({ length: 6 }, (_, i) => ({
    id: `hd_petal_${seq++}`,
    x: i < 3 ? 110 + i * 52 : 1040 + (i - 3) * 44,
    y: 310 + (i % 3) * 58,
    vx: 10 + (i % 2) * 5,
    vy: 18 + (i % 3) * 4,
    phase: i * 1.4,
    lifeMs: i * 700,
    maxLifeMs: 6500,
  }));

  return {
    elapsedMs: 0,
    accumulatorMs: 0,
    rngState: scene.seeds.populationSeed >>> 0,
    residents,
    npcs,
    traffic,
    animals,
    petals,
    nextSeq: seq,
  };
}

/**
 * Reconciles persistent resident schedules (female café owner & bus-stop girl)
 * on hourly transitions, visibility resume, or timezone changes WITHOUT resetting
 * procedural NPC positions, traffic, animals, or simulation elapsed time.
 */
export function reconcileHdSimulationTime(
  state: HdSimulationState,
  scene: HdSceneModel,
  localDate: string,
  localHour: number,
  options: {
    isInitialLoad?: boolean;
    reducedMotion?: boolean;
    reason?: HdTimeTransitionReason;
    timeZone?: string;
  } = {},
): HdSimulationState {
  state.residents.cafeOwner.present = isCafeOwnerScheduled(localHour);
  if (!scene.cafeOpen && state.residents.cafeOwner.present) {
    state.residents.cafeOwner.action = "idle";
  }
  state.residents.busStop = reconcileBusStopForTime(
    state.residents.busStop,
    localDate,
    localHour,
    {
      isInitialLoad: options.isInitialLoad ?? false,
      reducedMotion: options.reducedMotion ?? false,
      reason: options.reason,
      timeZone: options.timeZone,
    },
  );
  return state;
}

function advanceLane(
  vehicles: HdTrafficActor[],
  laneName: "west" | "east",
  dtSec: number,
  dtMs: number,
  activeBusX: number | null,
): void {
  const lane = HD_ROAD_LANES[laneName];
  const sorted = [...vehicles].sort((a, b) => (lane.dir === 1 ? b.x - a.x : a.x - b.x));
  let prevX: number | null = null;
  let prevSpeed = 0;

  for (const v of sorted) {
    v.animTimeMs += dtMs;
    let speed = v.speedPxPerSec;

    // Westbound traffic yields gracefully behind active city bus inside bus bay
    if (laneName === "west" && activeBusX !== null) {
      const gapToBus = v.x - activeBusX;
      if (gapToBus > 0 && gapToBus < HD_SIMULATION_CAPS.BUS_CLEARANCE_GAP) {
        speed = 0;
      }
    }

    if (prevX !== null) {
      const gap = lane.dir === 1 ? prevX - v.x : v.x - prevX;
      if (gap <= HD_SIMULATION_CAPS.HARD_VEHICLE_STOP_GAP) {
        speed = 0;
      } else if (gap < HD_SIMULATION_CAPS.SAFE_VEHICLE_FOLLOW_GAP) {
        speed = Math.min(speed, prevSpeed);
      }
    }
    v.x += lane.dir * speed * dtSec;
    if (prevX !== null) {
      if (lane.dir === 1 && prevX - v.x < HD_SIMULATION_CAPS.HARD_VEHICLE_STOP_GAP) {
        v.x = prevX - HD_SIMULATION_CAPS.HARD_VEHICLE_STOP_GAP;
      } else if (lane.dir === -1 && v.x - prevX < HD_SIMULATION_CAPS.HARD_VEHICLE_STOP_GAP) {
        v.x = prevX + HD_SIMULATION_CAPS.HARD_VEHICLE_STOP_GAP;
      }
    }
    if (lane.dir === 1 && v.x > lane.despawnX) {
      v.x = lane.spawnX;
    } else if (lane.dir === -1 && v.x < lane.despawnX) {
      v.x = lane.spawnX;
    }
    prevX = v.x;
    prevSpeed = speed;
  }
}

function stepFixedHdTick(state: HdSimulationState, dtMs: number, cafeOpen: boolean): void {
  const dtSec = dtMs / 1000;
  state.elapsedMs += dtMs;

  stepCafeOwnerResident(state.residents.cafeOwner, cafeOpen, dtMs);
  stepBusStopSequence(state.residents.busStop, dtMs);

  for (const npc of state.npcs) {
    npc.animTimeMs += dtMs;
    if (!npc.walking) continue;
    const dir = npc.facing === "right" ? 1 : -1;
    npc.x += dir * npc.speedPxPerSec * dtSec;
    npc.y = Math.min(HD_SIDEWALK_MAX_Y - 4, npc.y);
    if (npc.x > HD_WORLD_WIDTH + 48) npc.x = -48;
    if (npc.x < -48) npc.x = HD_WORLD_WIDTH + 48;
  }

  const activeBusX = state.residents.busStop.busPhase !== "inactive" ? state.residents.busStop.busX : null;
  advanceLane(
    state.traffic.filter((v) => v.lane === "east"),
    "east",
    dtSec,
    dtMs,
    null,
  );
  advanceLane(
    state.traffic.filter((v) => v.lane === "west"),
    "west",
    dtSec,
    dtMs,
    activeBusX,
  );

  for (const animal of state.animals) {
    animal.animTimeMs += dtMs;
    if (animal.species === "cat" && animal.speedPxPerSec > 0) {
      animal.x += animal.dir * animal.speedPxPerSec * dtSec;
      if (animal.x > 808) animal.dir = -1;
      if (animal.x < 712) animal.dir = 1;
    }
  }

  for (let i = 0; i < state.petals.length; i++) {
    const p = state.petals[i]!;
    p.lifeMs += dtMs;
    const sway = Math.sin(p.lifeMs / 650 + p.phase) * 14;
    p.x += (p.vx + sway) * dtSec;
    p.y += p.vy * dtSec;
    if (p.y > 654 || p.lifeMs >= p.maxLifeMs) {
      p.lifeMs = 0;
      const base = i < 3 ? 90 : 1030;
      p.x = base + ((p.phase * 70) % 180);
      p.y = 320 + ((p.phase * 30) % 40);
    }
  }
}

export function stepHdSimulation(
  state: HdSimulationState,
  rawDtMs: number,
  cafeOpen = true,
): HdSimulationState {
  const clamped = Math.max(0, Math.min(rawDtMs, HD_SIMULATION_CAPS.MAX_DT_MS));
  state.accumulatorMs += clamped;
  let steps = 0;
  while (
    state.accumulatorMs >= HD_SIMULATION_CAPS.FIXED_STEP_MS &&
    steps < HD_SIMULATION_CAPS.MAX_STEPS_PER_FRAME
  ) {
    stepFixedHdTick(state, HD_SIMULATION_CAPS.FIXED_STEP_MS, cafeOpen);
    state.accumulatorMs -= HD_SIMULATION_CAPS.FIXED_STEP_MS;
    steps++;
  }
  return state;
}

export function projectHdSimulationEntities(state: HdSimulationState): HdSceneEntity[] {
  const out: HdSceneEntity[] = [];

  // 1. Permanent Female Café Owner
  const owner = state.residents.cafeOwner;
  if (owner.present) {
    const spriteId = getOwnerSpriteId(owner.action);
    out.push({
      id: owner.residentId,
      spriteId,
      category: "character",
      renderPass: "ySorted",
      x: Math.round(owner.x),
      y: Math.round(owner.y),
      sortY: Math.round(owner.y),
      layerOrder: 1,
      flipX: owner.facing === "left",
      staticFrame: frameFor(spriteId, owner.animTimeMs),
    });
  }

  // 2. Permanent Bus-Stop Girl & City Bus
  const busStop = state.residents.busStop;
  if (busStop.girlState !== "absent") {
    const spriteId = getBusGirlSpriteId(busStop.girlPose);
    const walkingLeft =
      busStop.girlState === "boarding" && HD_BUS_STOP_ANCHOR.boardX < busStop.girlX;
    out.push({
      id: busStop.residentId,
      spriteId,
      category: "character",
      renderPass: "ySorted",
      x: Math.round(busStop.girlX),
      y: Math.round(busStop.girlY),
      sortY:
        busStop.girlState === "waiting"
          ? HD_BUS_STOP_ANCHOR.benchSeatY
          : Math.round(busStop.girlY),
      layerOrder: 2,
      flipX: walkingLeft,
      staticFrame: frameFor(spriteId, busStop.animTimeMs),
    });
  }

  if (busStop.busPhase !== "inactive") {
    out.push({
      id: "hd_city_bus",
      spriteId: busStop.busPhase === "boarding" ? "hd_city_bus_open" : "hd_city_bus_closed",
      category: "vehicle",
      renderPass: "ySorted",
      x: Math.round(busStop.busX),
      y: Math.round(busStop.busY),
      sortY: Math.round(busStop.busY),
      layerOrder: 3,
      flipX: false,
    });
  }

  // 3. Procedural contribution-driven NPCs
  for (const npc of state.npcs) {
    out.push({
      id: npc.id,
      spriteId: npc.spriteId,
      category: "character",
      renderPass: "ySorted",
      x: Math.round(npc.x),
      y: Math.round(npc.y),
      sortY: Math.round(npc.y),
      layerOrder: npc.role === "seated_customer" ? 2 : 1,
      flipX: npc.facing === "left",
      staticFrame: frameFor(npc.spriteId, npc.animTimeMs),
    });
  }

  // 4. Moving traffic
  for (const v of state.traffic) {
    out.push({
      id: v.id,
      spriteId: v.spriteId,
      category: "vehicle",
      renderPass: "ySorted",
      x: Math.round(v.x),
      y: Math.round(v.y),
      sortY: Math.round(v.y),
      layerOrder: 2,
      flipX: HD_ROAD_LANES[v.lane].flipX,
      staticFrame: frameFor(v.spriteId, v.animTimeMs),
    });
  }

  // 5. Animals
  for (const animal of state.animals) {
    out.push({
      id: animal.id,
      spriteId: animal.spriteId,
      category: "animal",
      renderPass: "ySorted",
      x: Math.round(animal.x),
      y: Math.round(animal.y),
      sortY: Math.round(animal.y),
      layerOrder: 1,
      flipX: animal.dir === -1,
      staticFrame: frameFor(animal.spriteId, animal.animTimeMs),
    });
  }

  // 6. Bougainvillea petals
  for (const p of state.petals) {
    out.push({
      id: p.id,
      spriteId: "hd_fallen_leaf",
      category: "fx",
      renderPass: "overhead",
      x: Math.round(p.x),
      y: Math.round(p.y),
      sortY: 900,
      layerOrder: 8,
      staticFrame: frameFor("hd_fallen_leaf", p.lifeMs),
    });
  }

  return out;
}
