import { createRng } from "@/engine/prng";
import { getHdSpriteMeta, HD_SIDEWALK_MAX_Y, type HdSpriteId } from "./hd-registry";
import {
  HD_BARISTA_POS,
  HD_ROAD_LANES,
  HD_TABLE_SLOTS,
  type HdSceneEntity,
  type HdSceneModel,
} from "./hd-scene";

export const HD_SIMULATION_CAPS = {
  FIXED_STEP_MS: 20,
  MAX_DT_MS: 100,
  MAX_STEPS_PER_FRAME: 5,
  SAFE_VEHICLE_FOLLOW_GAP: 150,
  HARD_VEHICLE_STOP_GAP: 112,
  MAX_TRAFFIC: 2,
  MAX_PETALS: 8,
} as const;

export interface HdNpcActor {
  id: string;
  role: "barista" | "seated_customer" | "student" | "pedestrian";
  spriteId: HdSpriteId;
  x: number;
  y: number;
  facing: "left" | "right";
  speedPxPerSec: number;
  walking: boolean;
  animTimeMs: number;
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

export interface HdSimulationState {
  elapsedMs: number;
  accumulatorMs: number;
  rngState: number;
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
 * Creates a deterministic living simulation state for the HD Cà Phê Hẻm prototype.
 * Animals remain peaceful and alive even at zero contribution activity.
 */
export function createInitialHdSimulation(scene: HdSceneModel): HdSimulationState {
  const rng = createRng(scene.seeds.populationSeed);
  const npcs: HdNpcActor[] = [];
  let seq = 1;

  if (scene.cafeOpen) {
    // Barista stands BEHIND the wooden counter (`y=562 < counter.y=582`) for true depth occlusion
    npcs.push({
      id: `hd_barista_${seq++}`,
      role: "barista",
      spriteId: scene.activityTier === "high" ? "hd_barista_pour" : "hd_barista_wipe",
      x: HD_BARISTA_POS.x,
      y: HD_BARISTA_POS.y,
      facing: "right",
      speedPxPerSec: 0,
      walking: false,
      animTimeMs: 0,
    });
  }

  // Populate seated café customers based on activity tier & active tables
  if (scene.activityTier !== "quiet" && scene.activityTier !== "unavailable") {
    const seatedGoal =
      scene.activityTier === "low" ? 1 : scene.activityTier === "medium" ? 3 : 6;
    const activeTables = HD_TABLE_SLOTS.filter((t) => scene.activeTableIds.includes(t.id));
    let placed = 0;

    for (let ti = 0; ti < activeTables.length && placed < seatedGoal; ti++) {
      const tbl = activeTables[ti]!;
      npcs.push({
        id: `hd_cust_${seq++}`,
        role: "seated_customer",
        spriteId: ti % 2 === 0 ? "hd_customer_student_sit" : "hd_customer_hoodie_sit",
        x: tbl.leftSeatX + 4,
        y: tbl.seatY + 4,
        facing: "right",
        speedPxPerSec: 0,
        walking: false,
        animTimeMs: ti * 310,
      });
      placed++;
      if (placed < seatedGoal) {
        npcs.push({
          id: `hd_cust_${seq++}`,
          role: "seated_customer",
          spriteId: ti % 2 === 0 ? "hd_customer_hoodie_sit" : "hd_customer_student_sit",
          x: tbl.rightSeatX - 4,
          y: tbl.seatY + 4,
          facing: "left",
          speedPxPerSec: 0,
          walking: false,
          animTimeMs: ti * 310 + 480,
        });
        placed++;
      }
    }
  }

  // Calm standing student girl near café entrance (low+)
  if (scene.activityTier !== "quiet") {
    npcs.push({
      id: `hd_student_idle_${seq++}`,
      role: "student",
      spriteId: "hd_student_girl_idle",
      x: 1054,
      y: 626,
      facing: "left",
      speedPxPerSec: 0,
      walking: false,
      animTimeMs: 240,
    });
  }

  // Sidewalk walkers strictly bounded inside y=602..652 (<= HD_SIDEWALK_MAX_Y=660)
  const walkerCount =
    scene.activityTier === "quiet"
      ? 1
      : scene.activityTier === "low"
        ? 1
        : scene.activityTier === "medium"
          ? 2
          : 3;

  for (let i = 0; i < walkerCount; i++) {
    const isStudent = i % 2 === 0;
    const goingRight = i % 2 === 0;
    npcs.push({
      id: `hd_walker_${seq++}`,
      role: isStudent ? "student" : "pedestrian",
      spriteId: isStudent ? "hd_student_boy_walk" : "hd_pedestrian_walk",
      x: 180 + i * 380 + rng.int(-40, 40),
      y: i === 1 ? 614 : 650,
      facing: goingRight ? "right" : "left",
      speedPxPerSec: rng.int(34, 46),
      walking: true,
      animTimeMs: i * 190,
    });
  }

  // Road traffic riders (pink-helmet scooter eastbound, delivery motorbike westbound)
  const traffic: HdTrafficActor[] = [];
  if (scene.activityTier !== "quiet") {
    traffic.push({
      id: `hd_traffic_${seq++}`,
      spriteId: "hd_rider_scooter",
      lane: "east",
      x: 420,
      y: HD_ROAD_LANES.east.y,
      speedPxPerSec: 78,
      animTimeMs: 0,
    });
  }
  if (scene.activityTier === "medium" || scene.activityTier === "high") {
    traffic.push({
      id: `hd_traffic_${seq++}`,
      spriteId: "hd_rider_delivery",
      lane: "west",
      x: 1120,
      y: HD_ROAD_LANES.west.y,
      speedPxPerSec: 84,
      animTimeMs: 90,
    });
  }

  // Animals always present regardless of GitHub activity
  const animals: HdAnimalActor[] = [
    {
      id: "hd_animal_dog",
      species: "dog",
      spriteId: "hd_sleeping_dog",
      x: 742,
      y: 656,
      dir: 1,
      speedPxPerSec: 0,
      animTimeMs: 0,
    },
    {
      id: "hd_animal_cat",
      species: "cat",
      spriteId: "hd_calico_cat",
      x: 406,
      y: 648,
      dir: 1,
      speedPxPerSec: 18,
      animTimeMs: 140,
    },
  ];

  // Gentle falling bougainvillea petals drifting from the rooftop vine
  const petals: HdPetalParticle[] = Array.from({ length: 4 }, (_, i) => ({
    id: `hd_petal_${seq++}`,
    x: 760 + i * 38,
    y: 340 + i * 48,
    vx: 10 + (i % 2) * 5,
    vy: 18 + (i % 3) * 4,
    phase: i * 1.4,
    lifeMs: i * 800,
    maxLifeMs: 6500,
  }));

  return {
    elapsedMs: 0,
    accumulatorMs: 0,
    rngState: scene.seeds.populationSeed >>> 0,
    npcs,
    traffic,
    animals,
    petals,
    nextSeq: seq,
  };
}

function advanceLane(vehicles: HdTrafficActor[], laneName: "west" | "east", dtSec: number, dtMs: number): void {
  const lane = HD_ROAD_LANES[laneName];
  const sorted = [...vehicles].sort((a, b) => (lane.dir === 1 ? b.x - a.x : a.x - b.x));
  let prevX: number | null = null;
  let prevSpeed = 0;

  for (const v of sorted) {
    v.animTimeMs += dtMs;
    let speed = v.speedPxPerSec;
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

function stepFixedHdTick(state: HdSimulationState, dtMs: number): void {
  const dtSec = dtMs / 1000;
  state.elapsedMs += dtMs;

  for (const npc of state.npcs) {
    npc.animTimeMs += dtMs;
    if (!npc.walking) continue;
    const dir = npc.facing === "right" ? 1 : -1;
    npc.x += dir * npc.speedPxPerSec * dtSec;
    npc.y = Math.min(HD_SIDEWALK_MAX_Y - 4, npc.y);
    if (npc.x > 1488) npc.x = -48;
    if (npc.x < -48) npc.x = 1488;
  }

  advanceLane(
    state.traffic.filter((v) => v.lane === "east"),
    "east",
    dtSec,
    dtMs,
  );
  advanceLane(
    state.traffic.filter((v) => v.lane === "west"),
    "west",
    dtSec,
    dtMs,
  );

  for (const animal of state.animals) {
    animal.animTimeMs += dtMs;
    if (animal.species === "cat") {
      animal.x += animal.dir * animal.speedPxPerSec * dtSec;
      if (animal.x > 468) animal.dir = -1;
      if (animal.x < 330) animal.dir = 1;
    }
  }

  for (const p of state.petals) {
    p.lifeMs += dtMs;
    const sway = Math.sin(p.lifeMs / 650 + p.phase) * 14;
    p.x += (p.vx + sway) * dtSec;
    p.y += p.vy * dtSec;
    if (p.y > 654 || p.lifeMs >= p.maxLifeMs) {
      p.lifeMs = 0;
      p.x = 740 + ((p.phase * 70) % 180);
      p.y = 326 + ((p.phase * 30) % 40);
    }
  }
}

export function stepHdSimulation(state: HdSimulationState, rawDtMs: number): HdSimulationState {
  const clamped = Math.max(0, Math.min(rawDtMs, HD_SIMULATION_CAPS.MAX_DT_MS));
  state.accumulatorMs += clamped;
  let steps = 0;
  while (
    state.accumulatorMs >= HD_SIMULATION_CAPS.FIXED_STEP_MS &&
    steps < HD_SIMULATION_CAPS.MAX_STEPS_PER_FRAME
  ) {
    stepFixedHdTick(state, HD_SIMULATION_CAPS.FIXED_STEP_MS);
    state.accumulatorMs -= HD_SIMULATION_CAPS.FIXED_STEP_MS;
    steps++;
  }
  return state;
}

export function projectHdSimulationEntities(state: HdSimulationState): HdSceneEntity[] {
  const out: HdSceneEntity[] = [];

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
