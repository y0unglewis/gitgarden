import { getSpriteMeta, type SpriteId } from "@/assets/registry";
import type { ActivityTier } from "@/domain/activity/classify";
import type { AlleySceneModel, SceneEntity } from "../scene-types";
import { hasLaneClearance, isSlotAvailable, releaseSlot, reserveSlot } from "./occupancy";
import {
  BIRD_PERCHES,
  CAT_SPOTS,
  DOG_SPOTS,
  EAST_SPAWN_X,
  INTERACTION_SLOTS,
  LEAF_ORIGINS,
  LOWER_WALKWAY_Y,
  ROAD_LANES,
  UPPER_SIDEWALK_Y,
  WEST_SPAWN_X,
  computeSidewalkPath,
} from "./paths";
import type {
  AnimalAgent,
  AnimalState,
  LeafParticle,
  NpcAgent,
  NpcRole,
  Point,
  PopulationProfile,
  SimulationState,
  TrafficAgent,
  TrafficKind,
} from "./types";

export const SIMULATION_CAPS = {
  MAX_NPCS: 18,
  MAX_TRAFFIC: 3,
  MAX_ANIMALS: 6,
  MAX_LEAVES: 6,
  MAX_DT_MS: 100,
} as const;

interface InlineRng {
  next: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
}

function makeInlineRng(stateRef: { rngState: number }): InlineRng {
  const next = (): number => {
    stateRef.rngState = (stateRef.rngState + 0x6d2b79f5) | 0;
    let t = Math.imul(stateRef.rngState ^ (stateRef.rngState >>> 15), 1 | stateRef.rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => items[Math.floor(next() * items.length)]!,
  };
}

/**
 * Pure contribution-tier-to-population mapping.
 * Note: `unavailable` produces a normal neutral neighborhood (distinct from `quiet`/0).
 * Animals are intentionally NOT part of this profile — they stay alive even at zero activity.
 */
export function getPopulationProfile(tier: ActivityTier, hasLongStreak: boolean): PopulationProfile {
  if (tier === "quiet") {
    return {
      targetVisitors: 2,
      targetStudents: 0,
      maxTraffic: 1,
      activeStorefronts: {
        cafe: false,
        banhmi: false,
        grocery: true,
        bookstore: true,
        repair: false,
      },
    };
  }
  if (tier === "unavailable") {
    return {
      targetVisitors: 5,
      targetStudents: 2,
      maxTraffic: 2,
      activeStorefronts: {
        cafe: true,
        banhmi: true,
        grocery: true,
        bookstore: true,
        repair: false,
      },
    };
  }
  if (tier === "low") {
    return {
      targetVisitors: 4,
      targetStudents: 1,
      maxTraffic: 1,
      activeStorefronts: {
        cafe: true,
        banhmi: true,
        grocery: true,
        bookstore: true,
        repair: false,
      },
    };
  }
  if (tier === "medium") {
    return {
      targetVisitors: 7,
      targetStudents: 2,
      maxTraffic: 2,
      activeStorefronts: {
        cafe: true,
        banhmi: true,
        grocery: true,
        bookstore: true,
        repair: true,
      },
    };
  }
  // high / long-streak (strictly bounded under SIMULATION_CAPS)
  return {
    targetVisitors: hasLongStreak ? 11 : 10,
    targetStudents: 3,
    maxTraffic: 3,
    activeStorefronts: {
      cafe: true,
      banhmi: true,
      grocery: true,
      bookstore: true,
      repair: true,
    },
  };
}

function getWalkSpriteForRole(role: NpcRole, variant: number, carryingBag?: boolean): SpriteId {
  if (role === "student") return variant % 2 === 0 ? "npc_student_a_walk" : "npc_student_b_walk";
  if (role === "grocery_customer" && carryingBag) return "npc_shopper_bag_walk";
  if (role === "coffee_customer") return "npc_coffee_cust_walk";
  return variant % 2 === 0 ? "npc_pedestrian_a_walk" : "npc_pedestrian_b_walk";
}

function getIdleSpriteForNpc(npc: NpcAgent): SpriteId {
  switch (npc.state) {
    case "drinking":
      return "npc_coffee_cust_drink";
    case "reading":
      return "npc_reader_sit";
    case "working":
      if (npc.role === "barista") return "npc_barista_work";
      if (npc.role === "banhmi_vendor") return "npc_banhmi_vendor_work";
      if (npc.role === "grocery_owner") return "npc_grocery_owner_idle";
      if (npc.role === "bookstore_owner") return "npc_bookstore_owner_idle";
      if (npc.role === "mechanic") return "npc_mechanic_work";
      return "npc_pedestrian_a_walk";
    case "walking":
    case "leaving":
      return getWalkSpriteForRole(npc.role, npc.variant, npc.carryingBag);
    case "waiting":
    case "shopping":
    case "idle":
    default:
      if (npc.role === "student") return npc.variant % 2 === 0 ? "npc_student_a_idle" : "npc_student_b_idle";
      if (npc.role === "grocery_owner") return "npc_grocery_owner_idle";
      if (npc.role === "bookstore_owner") return "npc_bookstore_owner_idle";
      return getWalkSpriteForRole(npc.role, npc.variant, npc.carryingBag);
  }
}

interface CafeSeatTarget {
  slotId: string;
  x: number;
  y: number;
  facing: "left" | "right";
}

/** Extracts available café seating coordinates directly from the tables placed in `scene` */
function extractCafeSeatTargets(scene: AlleySceneModel): CafeSeatTarget[] {
  const targets: CafeSeatTarget[] = [];
  for (const entity of scene.entities) {
    if (entity.spriteId !== "table_low" || !entity.groupId) continue;
    targets.push(
      { slotId: `${entity.groupId}_dyn_l`, x: entity.x - 16, y: entity.y + 3, facing: "right" },
      { slotId: `${entity.groupId}_dyn_r`, x: entity.x + 16, y: entity.y + 3, facing: "left" },
    );
  }
  return targets;
}

function getAnimalSprite(animal: AnimalAgent): SpriteId {
  if (animal.species === "cat") {
    switch (animal.state) {
      case "walking":
        return "animal_cat_walk";
      case "sitting":
        return "animal_cat_sit";
      case "stretching":
        return "animal_cat_stretch";
      case "sleeping":
      default:
        return "animal_cat_sleep";
    }
  }
  if (animal.species === "dog") {
    switch (animal.state) {
      case "walking":
        return "animal_dog_walk";
      case "sitting":
        return "animal_dog_sit";
      case "lying":
      default:
        return "animal_dog_lie";
    }
  }
  return animal.state === "flying" ? "animal_bird_fly" : "animal_bird_perch";
}

function buildTrafficSprite(kind: TrafficKind): SpriteId {
  switch (kind) {
    case "motorbike_a":
      return "traffic_motorbike_a";
    case "motorbike_b":
      return "traffic_motorbike_b";
    case "delivery":
      return "traffic_delivery_rider";
    case "cyclist":
    default:
      return "traffic_cyclist";
  }
}

function spawnStorefrontWorker(
  id: string,
  role: NpcRole,
  slotId: keyof typeof INTERACTION_SLOTS,
  reserved: Record<string, string>,
  facing: "left" | "right" = "right",
  variant = 0,
): NpcAgent {
  const slot = INTERACTION_SLOTS[slotId];
  reserveSlot(reserved, slot.id, id);
  const npc: NpcAgent = {
    id,
    role,
    state: "working",
    spriteId: "npc_pedestrian_a_walk",
    x: slot.x,
    y: slot.y,
    facing,
    speedPxPerSec: 0,
    path: [],
    pathIndex: 0,
    stateTimerMs: 999_999,
    animTimeMs: variant * 290,
    reservedSlotId: slot.id,
    variant,
  };
  npc.spriteId = getIdleSpriteForNpc(npc);
  return npc;
}

function createInitialAnimals(rng: InlineRng, envSeed: number): AnimalAgent[] {
  const animals: AnimalAgent[] = [];
  const catSpotA = CAT_SPOTS[envSeed % CAT_SPOTS.length]!;
  const catSpotB = CAT_SPOTS[(envSeed + 2) % CAT_SPOTS.length]!;
  const dogSpot = DOG_SPOTS[Math.floor(envSeed / 3) % DOG_SPOTS.length]!;

  const catStates: readonly AnimalState[] = ["sleeping", "sitting", "stretching"];
  animals.push(
    {
      id: "animal_cat_1",
      species: "cat",
      state: rng.pick(catStates),
      spriteId: "animal_cat_sleep",
      x: catSpotA.x,
      y: catSpotA.y,
      startX: catSpotA.x,
      startY: catSpotA.y,
      targetX: catSpotA.x,
      targetY: catSpotA.y,
      facing: rng.next() > 0.5 ? "right" : "left",
      stateTimerMs: 0,
      stateDurationMs: rng.int(5000, 9500),
      animTimeMs: rng.int(0, 800),
      baseSpotId: catSpotA.id,
    },
    {
      id: "animal_cat_2",
      species: "cat",
      state: rng.next() > 0.45 ? "sitting" : "sleeping",
      spriteId: "animal_cat_sit",
      x: catSpotB.x,
      y: catSpotB.y,
      startX: catSpotB.x,
      startY: catSpotB.y,
      targetX: catSpotB.x,
      targetY: catSpotB.y,
      facing: rng.next() > 0.5 ? "right" : "left",
      stateTimerMs: 0,
      stateDurationMs: rng.int(4500, 8500),
      animTimeMs: rng.int(0, 900),
      baseSpotId: catSpotB.id,
    },
    {
      id: "animal_dog_1",
      species: "dog",
      state: rng.next() > 0.4 ? "lying" : "sitting",
      spriteId: "animal_dog_lie",
      x: dogSpot.x,
      y: dogSpot.y,
      startX: dogSpot.x,
      startY: dogSpot.y,
      targetX: dogSpot.x,
      targetY: dogSpot.y,
      facing: rng.next() > 0.5 ? "right" : "left",
      stateTimerMs: 0,
      stateDurationMs: rng.int(5500, 10000),
      animTimeMs: rng.int(0, 1000),
      baseSpotId: dogSpot.id,
    },
  );

  // Two perched sparrows on wires/rooftops
  for (let i = 0; i < 2; i++) {
    const perch = BIRD_PERCHES[(envSeed + i * 2) % BIRD_PERCHES.length]!;
    animals.push({
      id: `animal_bird_${i + 1}`,
      species: "bird",
      state: "perching",
      spriteId: "animal_bird_perch",
      x: perch.x,
      y: perch.y,
      startX: perch.x,
      startY: perch.y,
      targetX: perch.x,
      targetY: perch.y,
      facing: i % 2 === 0 ? "right" : "left",
      stateTimerMs: 0,
      stateDurationMs: rng.int(4000, 8500),
      animTimeMs: i * 430,
      baseSpotId: perch.id,
    });
  }

  for (const animal of animals) {
    animal.spriteId = getAnimalSprite(animal);
  }
  return animals;
}

function createInitialTraffic(
  rng: InlineRng,
  profile: PopulationProfile,
  nextSeq: () => number,
): TrafficAgent[] {
  const traffic: TrafficAgent[] = [];
  if (profile.maxTraffic <= 0) return traffic;

  // Always seed 1 peaceful passing vehicle at t=0 for active tiers so scenes feel alive immediately
  const count = profile.maxTraffic >= 3 ? 2 : 1;
  const kinds: readonly TrafficKind[] = ["motorbike_a", "motorbike_b", "delivery", "cyclist"];
  for (let i = 0; i < count; i++) {
    const lane: "west" | "east" = i === 0 ? "east" : "west";
    const laneInfo = ROAD_LANES[lane];
    const kind = i === 0 ? rng.pick(kinds) : rng.pick(["motorbike_b", "cyclist"] as const);
    const speed = kind === "cyclist" ? rng.int(26, 36) : rng.int(52, 74);
    traffic.push({
      id: `traffic_${nextSeq()}`,
      kind,
      spriteId: buildTrafficSprite(kind),
      lane,
      x: lane === "east" ? rng.int(160, 420) : rng.int(640, 860),
      y: laneInfo.y,
      speedPxPerSec: speed,
      animTimeMs: i * 110,
    });
  }
  return traffic;
}

/**
 * Deterministically initializes the living simulation state for a given AlleySceneModel.
 * Produces rich, natural initial placement at `t = 0` so frozen/reduced-motion snapshots
 * depict a believable living Vietnamese neighborhood.
 */
export function createInitialSimulation(scene: AlleySceneModel): SimulationState {
  const state: SimulationState = {
    elapsedMs: 0,
    rngState: scene.seeds.populationSeed >>> 0,
    npcs: [],
    traffic: [],
    animals: [],
    leaves: [],
    reservedSlots: {},
    spawnCooldowns: {
      npcMs: 1200,
      trafficMs: 2800,
      leafMs: 1800,
    },
    nextEntitySeq: 1,
  };

  const rng = makeInlineRng(state);
  const nextSeq = () => state.nextEntitySeq++;
  const profile = getPopulationProfile(scene.activityTier, scene.hasLongStreak);

  // 1. Storefront workers
  if (profile.activeStorefronts.bookstore) {
    state.npcs.push(
      spawnStorefrontWorker(`npc_${nextSeq()}`, "bookstore_owner", "komorebi_owner_spot", state.reservedSlots, "left", 0),
    );
  }
  if (profile.activeStorefronts.grocery) {
    state.npcs.push(
      spawnStorefrontWorker(`npc_${nextSeq()}`, "grocery_owner", "taphoa_owner_spot", state.reservedSlots, "right", 1),
    );
  }
  if (profile.activeStorefronts.cafe) {
    state.npcs.push(
      spawnStorefrontWorker(`npc_${nextSeq()}`, "barista", "cafe_barista_spot", state.reservedSlots, "right", 0),
    );
  }
  if (profile.activeStorefronts.banhmi) {
    state.npcs.push(
      spawnStorefrontWorker(`npc_${nextSeq()}`, "banhmi_vendor", "banhmi_vendor_spot", state.reservedSlots, "left", 2),
    );
  }
  if (profile.activeStorefronts.repair) {
    state.npcs.push(
      spawnStorefrontWorker(`npc_${nextSeq()}`, "mechanic", "suaxe_mechanic_spot", state.reservedSlots, "right", 0),
    );
  }

  // 2. Initial storefront readers / shoppers / café drinkers so t=0 scenes tell stories immediately
  const cafeSeats = extractCafeSeatTargets(scene);

  // Komorebi reader on exterior wooden bench for active & unavailable tiers
  if (scene.activityTier !== "quiet" && isSlotAvailable(state.reservedSlots, "komorebi_bench_seat")) {
    const readerId = `npc_${nextSeq()}`;
    reserveSlot(state.reservedSlots, "komorebi_bench_seat", readerId);
    const slot = INTERACTION_SLOTS.komorebi_bench_seat;
    state.npcs.push({
      id: readerId,
      role: "bookstore_customer",
      state: "reading",
      spriteId: "npc_reader_sit",
      x: slot.x,
      y: slot.y,
      facing: "right",
      speedPxPerSec: 22,
      path: [],
      pathIndex: 0,
      stateTimerMs: rng.int(6500, 12000),
      animTimeMs: rng.int(0, 900),
      reservedSlotId: slot.id,
      variant: 1,
    });
  }

  // Initial seated coffee drinkers synced to active café tables
  const initialDrinkers =
    scene.activityTier === "quiet"
      ? 0
      : scene.activityTier === "unavailable"
        ? 1
        : scene.activityTier === "low"
          ? 1
          : scene.activityTier === "medium"
            ? 3
            : Math.min(5, cafeSeats.length);

  for (let i = 0; i < Math.min(initialDrinkers, cafeSeats.length); i++) {
    const seat = cafeSeats[(i + scene.seeds.dailyEnvSeed) % cafeSeats.length]!;
    if (!isSlotAvailable(state.reservedSlots, seat.slotId)) continue;
    const id = `npc_${nextSeq()}`;
    reserveSlot(state.reservedSlots, seat.slotId, id);
    state.npcs.push({
      id,
      role: "coffee_customer",
      state: "drinking",
      spriteId: "npc_coffee_cust_drink",
      x: seat.x,
      y: seat.y,
      facing: seat.facing,
      speedPxPerSec: 24,
      path: [],
      pathIndex: 0,
      stateTimerMs: rng.int(7000, 14000),
      animTimeMs: rng.int(0, 1200),
      reservedSlotId: seat.slotId,
      variant: i % 2,
    });
  }

  // Bánh mì customer & grocery shopper for lively tiers
  if (
    (scene.activityTier === "medium" || scene.activityTier === "high") &&
    isSlotAvailable(state.reservedSlots, "banhmi_queue_1")
  ) {
    const id = `npc_${nextSeq()}`;
    reserveSlot(state.reservedSlots, "banhmi_queue_1", id);
    const slot = INTERACTION_SLOTS.banhmi_queue_1;
    state.npcs.push({
      id,
      role: "banhmi_customer",
      state: "waiting",
      spriteId: "npc_pedestrian_a_walk",
      x: slot.x,
      y: slot.y,
      facing: "right",
      speedPxPerSec: 24,
      path: [],
      pathIndex: 0,
      stateTimerMs: rng.int(3500, 7000),
      animTimeMs: 0,
      reservedSlotId: slot.id,
      variant: 0,
    });
  }

  if (
    (scene.activityTier === "medium" || scene.activityTier === "high") &&
    isSlotAvailable(state.reservedSlots, "taphoa_browse_1")
  ) {
    const id = `npc_${nextSeq()}`;
    reserveSlot(state.reservedSlots, "taphoa_browse_1", id);
    const slot = INTERACTION_SLOTS.taphoa_browse_1;
    state.npcs.push({
      id,
      role: "grocery_customer",
      state: "shopping",
      spriteId: "npc_shopper_bag_walk",
      x: slot.x,
      y: slot.y,
      facing: "right",
      speedPxPerSec: 23,
      path: [],
      pathIndex: 0,
      stateTimerMs: rng.int(3500, 7500),
      animTimeMs: 0,
      reservedSlotId: slot.id,
      carryingBag: true,
      variant: 1,
    });
  }

  // HCMUTE students walking / waiting near the open campus gate
  for (let i = 0; i < profile.targetStudents; i++) {
    const id = `npc_${nextSeq()}`;
    if (i === 0) {
      const targetX = i % 2 === 0 ? 790 : 880;
      state.npcs.push({
        id,
        role: "student",
        state: "walking",
        spriteId: getWalkSpriteForRole("student", i),
        x: 840,
        y: UPPER_SIDEWALK_Y - 12,
        facing: targetX >= 840 ? "right" : "left",
        speedPxPerSec: rng.int(22, 28),
        path: computeSidewalkPath({ x: 840, y: UPPER_SIDEWALK_Y - 12 }, { x: targetX, y: LOWER_WALKWAY_Y }),
        pathIndex: 0,
        stateTimerMs: 0,
        animTimeMs: i * 250,
        reservedSlotId: null,
        variant: i,
      });
    } else if (i === 1 && isSlotAvailable(state.reservedSlots, "hcmute_wait_1")) {
      reserveSlot(state.reservedSlots, "hcmute_wait_1", id);
      const slot = INTERACTION_SLOTS.hcmute_wait_1;
      state.npcs.push({
        id,
        role: "student",
        state: "idle",
        spriteId: "npc_student_b_idle",
        x: slot.x,
        y: slot.y,
        facing: "right",
        speedPxPerSec: 24,
        path: [],
        pathIndex: 0,
        stateTimerMs: rng.int(4000, 8000),
        animTimeMs: 220,
        reservedSlotId: slot.id,
        variant: 1,
      });
    } else {
      const startX = rng.int(620, 740);
      state.npcs.push({
        id,
        role: "student",
        state: "walking",
        spriteId: getWalkSpriteForRole("student", i),
        x: startX,
        y: LOWER_WALKWAY_Y,
        facing: "right",
        speedPxPerSec: rng.int(24, 30),
        path: computeSidewalkPath({ x: startX, y: LOWER_WALKWAY_Y }, INTERACTION_SLOTS.hcmute_gate_inside),
        pathIndex: 0,
        stateTimerMs: 0,
        animTimeMs: i * 180,
        reservedSlotId: null,
        arrivalState: "entering",
        variant: i,
      });
    }
  }

  // Casual strolling pedestrians (always at least 1 even at quiet tier!)
  const strollingCount = Math.max(1, scene.activityTier === "quiet" ? 1 : scene.activityTier === "high" ? 2 : 1);
  for (let i = 0; i < strollingCount; i++) {
    const id = `npc_${nextSeq()}`;
    const goEast = i % 2 === 0;
    const startX = goEast ? rng.int(120, 320) : rng.int(520, 720);
    state.npcs.push({
      id,
      role: "pedestrian",
      state: "walking",
      spriteId: getWalkSpriteForRole("pedestrian", i + (scene.seeds.dailyEnvSeed % 2)),
      x: startX,
      y: LOWER_WALKWAY_Y,
      facing: goEast ? "right" : "left",
      speedPxPerSec: rng.int(20, 27),
      path: [{ x: goEast ? EAST_SPAWN_X : WEST_SPAWN_X, y: LOWER_WALKWAY_Y }],
      pathIndex: 0,
      stateTimerMs: 0,
      animTimeMs: i * 320,
      reservedSlotId: null,
      variant: i + (scene.seeds.dailyEnvSeed % 2),
    });
  }

  // 3. Initial peaceful traffic (strictly capped)
  state.traffic = createInitialTraffic(rng, profile, nextSeq);

  // 4. Independent animals (always alive even when contribution count is 0!)
  state.animals = createInitialAnimals(rng, scene.seeds.dailyEnvSeed);

  // 5. One gentle falling leaf at t=0 for subtle daytime atmosphere
  const leafOrigin = LEAF_ORIGINS[scene.seeds.dailyEnvSeed % LEAF_ORIGINS.length]!;
  state.leaves.push({
    id: `leaf_${nextSeq()}`,
    x: leafOrigin.x,
    y: leafOrigin.y,
    vx: 6,
    vy: 11,
    swayPhase: 0.4,
    animTimeMs: 0,
    lifeMs: 0,
    maxLifeMs: 5200,
  });

  return state;
}

function trySpawnVisitorNpc(
  state: SimulationState,
  scene: AlleySceneModel,
  profile: PopulationProfile,
  rng: InlineRng,
): void {
  const nonWorkerCount = state.npcs.filter(
    (n) =>
      n.role !== "barista" &&
      n.role !== "banhmi_vendor" &&
      n.role !== "grocery_owner" &&
      n.role !== "bookstore_owner" &&
      n.role !== "mechanic",
  ).length;
  const maxDesired = Math.min(SIMULATION_CAPS.MAX_NPCS - 5, profile.targetVisitors + profile.targetStudents);
  if (nonWorkerCount >= maxDesired || state.npcs.length >= SIMULATION_CAPS.MAX_NPCS) return;

  const id = `npc_${state.nextEntitySeq++}`;
  const fromEast = rng.next() > 0.5;
  const start: Point = { x: fromEast ? EAST_SPAWN_X : WEST_SPAWN_X, y: LOWER_WALKWAY_Y };
  const variant = rng.int(0, 3);
  const roll = rng.next();

  // Try reserving a free café seat
  if (profile.activeStorefronts.cafe && roll < 0.34) {
    const seats = extractCafeSeatTargets(scene);
    for (const seat of seats) {
      if (isSlotAvailable(state.reservedSlots, seat.slotId)) {
        reserveSlot(state.reservedSlots, seat.slotId, id);
        state.npcs.push({
          id,
          role: "coffee_customer",
          state: "walking",
          spriteId: getWalkSpriteForRole("coffee_customer", variant),
          x: start.x,
          y: start.y,
          facing: fromEast ? "left" : "right",
          speedPxPerSec: rng.int(22, 29),
          path: computeSidewalkPath(start, { x: seat.x, y: seat.y }),
          pathIndex: 0,
          stateTimerMs: 0,
          animTimeMs: 0,
          reservedSlotId: seat.slotId,
          arrivalState: "drinking",
          variant,
        });
        return;
      }
    }
  }

  // Try Komorebi bench reader
  if (profile.activeStorefronts.bookstore && roll < 0.52 && isSlotAvailable(state.reservedSlots, "komorebi_bench_seat")) {
    reserveSlot(state.reservedSlots, "komorebi_bench_seat", id);
    const slot = INTERACTION_SLOTS.komorebi_bench_seat;
    state.npcs.push({
      id,
      role: "bookstore_customer",
      state: "walking",
      spriteId: getWalkSpriteForRole("bookstore_customer", variant),
      x: start.x,
      y: start.y,
      facing: fromEast ? "left" : "right",
      speedPxPerSec: rng.int(21, 27),
      path: computeSidewalkPath(start, slot),
      pathIndex: 0,
      stateTimerMs: 0,
      animTimeMs: 0,
      reservedSlotId: slot.id,
      arrivalState: "reading",
      variant,
    });
    return;
  }

  // Try Bánh mì queue
  if (profile.activeStorefronts.banhmi && roll < 0.66) {
    for (const slotId of ["banhmi_queue_1", "banhmi_queue_2"] as const) {
      if (isSlotAvailable(state.reservedSlots, slotId)) {
        reserveSlot(state.reservedSlots, slotId, id);
        const slot = INTERACTION_SLOTS[slotId];
        state.npcs.push({
          id,
          role: "banhmi_customer",
          state: "walking",
          spriteId: getWalkSpriteForRole("banhmi_customer", variant),
          x: start.x,
          y: start.y,
          facing: fromEast ? "left" : "right",
          speedPxPerSec: rng.int(22, 28),
          path: computeSidewalkPath(start, slot),
          pathIndex: 0,
          stateTimerMs: 0,
          animTimeMs: 0,
          reservedSlotId: slot.id,
          arrivalState: "waiting",
          variant,
        });
        return;
      }
    }
  }

  // Try grocery shopping
  if (profile.activeStorefronts.grocery && roll < 0.8) {
    for (const slotId of ["taphoa_browse_1", "taphoa_browse_2"] as const) {
      if (isSlotAvailable(state.reservedSlots, slotId)) {
        reserveSlot(state.reservedSlots, slotId, id);
        const slot = INTERACTION_SLOTS[slotId];
        state.npcs.push({
          id,
          role: "grocery_customer",
          state: "walking",
          spriteId: getWalkSpriteForRole("grocery_customer", variant, false),
          x: start.x,
          y: start.y,
          facing: fromEast ? "left" : "right",
          speedPxPerSec: rng.int(22, 28),
          path: computeSidewalkPath(start, slot),
          pathIndex: 0,
          stateTimerMs: 0,
          animTimeMs: 0,
          reservedSlotId: slot.id,
          arrivalState: "shopping",
          variant,
        });
        return;
      }
    }
  }

  // University student entering campus gate or exiting campus gate
  if (profile.targetStudents > 0 && roll < 0.92) {
    const exiting = rng.next() > 0.5;
    if (exiting) {
      const dest: Point = { x: rng.next() > 0.5 ? EAST_SPAWN_X : WEST_SPAWN_X, y: LOWER_WALKWAY_Y };
      state.npcs.push({
        id,
        role: "student",
        state: "walking",
        spriteId: getWalkSpriteForRole("student", variant),
        x: INTERACTION_SLOTS.hcmute_gate_inside.x,
        y: INTERACTION_SLOTS.hcmute_gate_inside.y,
        facing: dest.x > 840 ? "right" : "left",
        speedPxPerSec: rng.int(24, 30),
        path: computeSidewalkPath(INTERACTION_SLOTS.hcmute_gate_inside, dest),
        pathIndex: 0,
        stateTimerMs: 0,
        animTimeMs: 0,
        reservedSlotId: null,
        variant,
      });
    } else {
      state.npcs.push({
        id,
        role: "student",
        state: "walking",
        spriteId: getWalkSpriteForRole("student", variant),
        x: start.x,
        y: start.y,
        facing: fromEast ? "left" : "right",
        speedPxPerSec: rng.int(24, 30),
        path: computeSidewalkPath(start, INTERACTION_SLOTS.hcmute_gate_inside),
        pathIndex: 0,
        stateTimerMs: 0,
        animTimeMs: 0,
        reservedSlotId: null,
        arrivalState: "entering",
        variant,
      });
    }
    return;
  }

  // Default: calm strolling pedestrian across sidewalk / lower walkway
  const end: Point = { x: fromEast ? WEST_SPAWN_X : EAST_SPAWN_X, y: LOWER_WALKWAY_Y };
  state.npcs.push({
    id,
    role: "pedestrian",
    state: "walking",
    spriteId: getWalkSpriteForRole("pedestrian", variant),
    x: start.x,
    y: start.y,
    facing: fromEast ? "left" : "right",
    speedPxPerSec: rng.int(20, 27),
    path: [end],
    pathIndex: 0,
    stateTimerMs: 0,
    animTimeMs: 0,
    reservedSlotId: null,
    variant,
  });
}

/**
 * Pure simulation tick advancing NPCs, storefront activities, road traffic,
 * independent animals, and gentle falling leaves.
 * Clamps delta time to `SIMULATION_CAPS.MAX_DT_MS` to prevent tab-suspension teleports.
 */
export function stepSimulation(
  state: SimulationState,
  rawDtMs: number,
  scene: AlleySceneModel,
): SimulationState {
  const dtMs = Math.max(0, Math.min(rawDtMs, SIMULATION_CAPS.MAX_DT_MS));
  const dtSec = dtMs / 1000;
  state.elapsedMs += dtMs;

  const rng = makeInlineRng(state);
  const profile = getPopulationProfile(scene.activityTier, scene.hasLongStreak);

  // 1. Advance NPCs
  const survivingNpcs: NpcAgent[] = [];
  for (const npc of state.npcs) {
    npc.animTimeMs += dtMs;

    if (npc.state === "working") {
      npc.spriteId = getIdleSpriteForNpc(npc);
      survivingNpcs.push(npc);
      continue;
    }

    if (npc.state === "walking" || npc.state === "leaving") {
      const target = npc.path[npc.pathIndex];
      if (!target) {
        if (npc.state === "leaving" || npc.arrivalState === "entering") {
          releaseSlot(state.reservedSlots, npc.reservedSlotId, npc.id);
          continue; // clean despawn offscreen or inside building/campus
        }
        const nextState = npc.arrivalState ?? "idle";
        npc.state = nextState;
        npc.stateTimerMs = rng.int(4500, 9000);
        npc.spriteId = getIdleSpriteForNpc(npc);
        survivingNpcs.push(npc);
        continue;
      }

      const dx = target.x - npc.x;
      const dy = target.y - npc.y;
      const dist = Math.hypot(dx, dy);
      const step = npc.speedPxPerSec * dtSec;

      if (Math.abs(dx) > 0.5) {
        npc.facing = dx >= 0 ? "right" : "left";
      }

      if (dist <= step) {
        npc.x = target.x;
        npc.y = target.y;
        npc.pathIndex++;
      } else {
        npc.x += (dx / dist) * step;
        npc.y += (dy / dist) * step;
      }
      npc.spriteId = getIdleSpriteForNpc(npc);
      survivingNpcs.push(npc);
      continue;
    }

    // Dwelling states: sitting, drinking, reading, shopping, waiting, idle
    npc.stateTimerMs -= dtMs;
    if (npc.stateTimerMs <= 0) {
      if (npc.role === "grocery_customer") {
        npc.carryingBag = true;
      }
      releaseSlot(state.reservedSlots, npc.reservedSlotId, npc.id);
      npc.reservedSlotId = null;
      const exitX = rng.next() > 0.5 ? EAST_SPAWN_X : WEST_SPAWN_X;
      npc.state = "leaving";
      npc.path = computeSidewalkPath({ x: npc.x, y: npc.y }, { x: exitX, y: LOWER_WALKWAY_Y });
      npc.pathIndex = 0;
    }
    npc.spriteId = getIdleSpriteForNpc(npc);
    survivingNpcs.push(npc);
  }
  state.npcs = survivingNpcs;

  // Periodic NPC spawner
  state.spawnCooldowns.npcMs -= dtMs;
  if (state.spawnCooldowns.npcMs <= 0) {
    trySpawnVisitorNpc(state, scene, profile, rng);
    state.spawnCooldowns.npcMs = rng.int(1600, 3200);
  }

  // 2. Advance peaceful road traffic lanes (zero teleportation, strict headway)
  const survivingTraffic: TrafficAgent[] = [];
  for (const veh of state.traffic) {
    const lane = ROAD_LANES[veh.lane];
    veh.animTimeMs += dtMs;
    veh.x += lane.dir * veh.speedPxPerSec * dtSec;
    if (lane.dir === 1 && veh.x > lane.despawnX) continue;
    if (lane.dir === -1 && veh.x < lane.despawnX) continue;
    survivingTraffic.push(veh);
  }
  state.traffic = survivingTraffic;

  state.spawnCooldowns.trafficMs -= dtMs;
  if (state.spawnCooldowns.trafficMs <= 0 && state.traffic.length < Math.min(SIMULATION_CAPS.MAX_TRAFFIC, profile.maxTraffic)) {
    const laneName: "west" | "east" = rng.next() > 0.5 ? "east" : "west";
    const lane = ROAD_LANES[laneName];
    if (hasLaneClearance(state.traffic, laneName, lane.spawnX, 160)) {
      const kinds: readonly TrafficKind[] = ["motorbike_a", "motorbike_b", "delivery", "cyclist"];
      const kind = rng.pick(kinds);
      const speed = kind === "cyclist" ? rng.int(26, 36) : rng.int(52, 76);
      state.traffic.push({
        id: `traffic_${state.nextEntitySeq++}`,
        kind,
        spriteId: buildTrafficSprite(kind),
        lane: laneName,
        x: lane.spawnX,
        y: lane.y,
        speedPxPerSec: speed,
        animTimeMs: 0,
      });
    }
    state.spawnCooldowns.trafficMs = rng.int(3400, 6200);
  }

  // 3. Advance independent animals (cats, dog, birds)
  for (const animal of state.animals) {
    animal.animTimeMs += dtMs;
    animal.stateTimerMs += dtMs;

    if (animal.species === "bird") {
      if (animal.state === "flying") {
        const t = Math.min(1, animal.stateTimerMs / Math.max(1, animal.stateDurationMs));
        const arcHeight = 28 * Math.sin(t * Math.PI);
        animal.x = animal.startX + (animal.targetX - animal.startX) * t;
        animal.y = animal.startY + (animal.targetY - animal.startY) * t - arcHeight;
        if (t >= 1) {
          animal.state = "perching";
          animal.stateTimerMs = 0;
          animal.stateDurationMs = rng.int(4500, 9500);
          animal.x = animal.targetX;
          animal.y = animal.targetY;
        }
      } else if (animal.stateTimerMs >= animal.stateDurationMs) {
        const nextPerch = rng.pick(BIRD_PERCHES);
        if (nextPerch.id !== animal.baseSpotId) {
          animal.baseSpotId = nextPerch.id;
          animal.startX = animal.x;
          animal.startY = animal.y;
          animal.targetX = nextPerch.x;
          animal.targetY = nextPerch.y;
          animal.facing = nextPerch.x >= animal.x ? "right" : "left";
          animal.state = "flying";
          animal.stateTimerMs = 0;
          animal.stateDurationMs = rng.int(1600, 2600);
        } else {
          animal.stateTimerMs = 0;
          animal.stateDurationMs = rng.int(4000, 7500);
        }
      }
    } else if (animal.species === "cat") {
      if (animal.state === "walking") {
        const dx = animal.targetX - animal.x;
        const speed = 13 * dtSec;
        if (Math.abs(dx) <= speed) {
          animal.x = animal.targetX;
          animal.state = rng.next() > 0.5 ? "sleeping" : "sitting";
          animal.stateTimerMs = 0;
          animal.stateDurationMs = rng.int(5000, 9500);
        } else {
          animal.x += Math.sign(dx) * speed;
          animal.facing = dx >= 0 ? "right" : "left";
        }
      } else if (animal.stateTimerMs >= animal.stateDurationMs) {
        const r = rng.next();
        if (r < 0.25) {
          const spot = rng.pick(CAT_SPOTS);
          animal.targetX = Math.max(40, Math.min(920, spot.x + rng.int(-18, 18)));
          animal.state = "walking";
          animal.stateTimerMs = 0;
        } else if (r < 0.5) {
          animal.state = "stretching";
          animal.stateTimerMs = 0;
          animal.stateDurationMs = rng.int(1800, 2600);
        } else if (r < 0.78) {
          animal.state = "sleeping";
          animal.stateTimerMs = 0;
          animal.stateDurationMs = rng.int(5500, 10000);
        } else {
          animal.state = "sitting";
          animal.stateTimerMs = 0;
          animal.stateDurationMs = rng.int(4000, 7500);
        }
      }
    } else {
      // dog (`chó vàng`)
      if (animal.state === "walking") {
        const dx = animal.targetX - animal.x;
        const speed = 14 * dtSec;
        if (Math.abs(dx) <= speed) {
          animal.x = animal.targetX;
          animal.state = rng.next() > 0.45 ? "lying" : "sitting";
          animal.stateTimerMs = 0;
          animal.stateDurationMs = rng.int(5500, 10000);
        } else {
          animal.x += Math.sign(dx) * speed;
          animal.facing = dx >= 0 ? "right" : "left";
        }
      } else if (animal.stateTimerMs >= animal.stateDurationMs) {
        const r = rng.next();
        if (r < 0.3) {
          const spot = rng.pick(DOG_SPOTS);
          animal.targetX = Math.max(44, Math.min(900, spot.x + rng.int(-24, 24)));
          animal.state = "walking";
          animal.stateTimerMs = 0;
        } else if (r < 0.65) {
          animal.state = "lying";
          animal.stateTimerMs = 0;
          animal.stateDurationMs = rng.int(5500, 10000);
        } else {
          animal.state = "sitting";
          animal.stateTimerMs = 0;
          animal.stateDurationMs = rng.int(4000, 8000);
        }
      }
    }

    animal.spriteId = getAnimalSprite(animal);
  }

  // 4. Advance gentle falling leaves
  const survivingLeaves: LeafParticle[] = [];
  for (const leaf of state.leaves) {
    leaf.lifeMs += dtMs;
    leaf.animTimeMs += dtMs;
    if (leaf.lifeMs >= leaf.maxLifeMs || leaf.y > 410) continue;
    const sway = Math.sin(leaf.lifeMs / 550 + leaf.swayPhase) * 9;
    leaf.x += (leaf.vx + sway) * dtSec;
    leaf.y += leaf.vy * dtSec;
    survivingLeaves.push(leaf);
  }
  state.leaves = survivingLeaves;

  state.spawnCooldowns.leafMs -= dtMs;
  if (state.spawnCooldowns.leafMs <= 0 && state.leaves.length < SIMULATION_CAPS.MAX_LEAVES) {
    const origin = rng.pick(LEAF_ORIGINS);
    state.leaves.push({
      id: `leaf_${state.nextEntitySeq++}`,
      x: origin.x + rng.int(-14, 14),
      y: origin.y + rng.int(-6, 6),
      vx: rng.int(2, 8),
      vy: rng.int(8, 14),
      swayPhase: rng.next() * Math.PI * 2,
      animTimeMs: 0,
      lifeMs: 0,
      maxLifeMs: rng.int(4500, 7000),
    });
    state.spawnCooldowns.leafMs = rng.int(1600, 3200);
  }

  return state;
}

function frameFor(spriteId: SpriteId, animTimeMs: number): number {
  const meta = getSpriteMeta(spriteId);
  if (!meta?.animation) return 0;
  return Math.floor(Math.max(0, animTimeMs) / meta.animation.frameDurationMs) % meta.animation.frames;
}

/**
 * Projects live SimulationState actors into render-ready SceneEntity objects.
 * Ground actors & road vehicles use `ySorted` pass so depth occlusion matches tables,
 * trees, and props seamlessly; birds & falling leaves render in `overhead`.
 */
export function projectSimulationEntities(state: SimulationState): SceneEntity[] {
  const out: SceneEntity[] = [];

  for (const npc of state.npcs) {
    if (npc.hiddenInside) continue;
    if (npc.x < -36 || npc.x > 996) continue;
    out.push({
      id: npc.id,
      spriteId: npc.spriteId,
      category: "character",
      renderPass: "ySorted",
      x: Math.round(npc.x),
      y: Math.round(npc.y),
      sortY: Math.round(npc.y),
      layerOrder: 1,
      flipX: npc.facing === "left",
      staticFrame: frameFor(npc.spriteId, npc.animTimeMs),
    });
  }

  for (const veh of state.traffic) {
    if (veh.x < -56 || veh.x > 1016) continue;
    out.push({
      id: veh.id,
      spriteId: veh.spriteId,
      category: "vehicle",
      renderPass: "ySorted",
      x: Math.round(veh.x),
      y: Math.round(veh.y),
      sortY: Math.round(veh.y),
      layerOrder: 1,
      flipX: ROAD_LANES[veh.lane].flipX,
      staticFrame: frameFor(veh.spriteId, veh.animTimeMs),
    });
  }

  for (const animal of state.animals) {
    const isOverhead = animal.species === "bird";
    out.push({
      id: animal.id,
      spriteId: animal.spriteId,
      category: "detail",
      renderPass: isOverhead ? "overhead" : "ySorted",
      x: Math.round(animal.x),
      y: Math.round(animal.y),
      sortY: isOverhead ? 50 : Math.round(animal.y),
      layerOrder: isOverhead ? 5 : 1,
      flipX: animal.facing === "left",
      staticFrame: frameFor(animal.spriteId, animal.animTimeMs),
    });
  }

  for (const leaf of state.leaves) {
    out.push({
      id: leaf.id,
      spriteId: "fx_falling_leaf",
      category: "fx",
      renderPass: "overhead",
      x: Math.round(leaf.x),
      y: Math.round(leaf.y),
      sortY: 52,
      layerOrder: 6,
      staticFrame: frameFor("fx_falling_leaf", leaf.animTimeMs),
    });
  }

  return out;
}
