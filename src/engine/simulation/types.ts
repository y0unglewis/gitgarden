import type { SpriteId } from "@/assets/registry";

export interface Point {
  x: number;
  y: number;
}

export type NpcRole =
  | "student"
  | "pedestrian"
  | "coffee_customer"
  | "barista"
  | "banhmi_vendor"
  | "banhmi_customer"
  | "grocery_owner"
  | "grocery_customer"
  | "bookstore_owner"
  | "bookstore_customer"
  | "mechanic";

export type NpcState =
  | "idle"
  | "walking"
  | "waiting"
  | "sitting"
  | "shopping"
  | "drinking"
  | "reading"
  | "working"
  | "entering"
  | "leaving";

export interface NpcAgent {
  id: string;
  role: NpcRole;
  state: NpcState;
  spriteId: SpriteId;
  x: number;
  y: number;
  facing: "left" | "right";
  speedPxPerSec: number;
  path: Point[];
  pathIndex: number;
  stateTimerMs: number;
  animTimeMs: number;
  reservedSlotId: string | null;
  carryingBag?: boolean;
  hiddenInside?: boolean;
  variant: number;
  /** Target action to enter upon arriving at reserved slot */
  arrivalState?: NpcState;
}

export type TrafficKind = "motorbike_a" | "motorbike_b" | "delivery" | "cyclist";

export interface TrafficAgent {
  id: string;
  kind: TrafficKind;
  spriteId: SpriteId;
  lane: "west" | "east";
  x: number;
  y: number;
  speedPxPerSec: number;
  animTimeMs: number;
}

export type AnimalSpecies = "cat" | "dog" | "bird";

export type AnimalState =
  | "walking"
  | "sitting"
  | "sleeping"
  | "stretching"
  | "lying"
  | "perching"
  | "flying";

export interface AnimalAgent {
  id: string;
  species: AnimalSpecies;
  state: AnimalState;
  spriteId: SpriteId;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  facing: "left" | "right";
  stateTimerMs: number;
  stateDurationMs: number;
  animTimeMs: number;
  baseSpotId: string;
}

export interface LeafParticle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  swayPhase: number;
  animTimeMs: number;
  lifeMs: number;
  maxLifeMs: number;
}

export interface SimulationState {
  elapsedMs: number;
  accumulatorMs: number;
  rngState: number;
  npcs: NpcAgent[];
  traffic: TrafficAgent[];
  animals: AnimalAgent[];
  leaves: LeafParticle[];
  reservedSlots: Record<string, string>;
  spawnCooldowns: {
    npcMs: number;
    trafficMs: number;
    leafMs: number;
  };
  nextEntitySeq: number;
}

export interface PopulationProfile {
  targetVisitors: number;
  targetStudents: number;
  maxTraffic: number;
  activeStorefronts: {
    cafe: boolean;
    banhmi: boolean;
    grocery: boolean;
    bookstore: boolean;
    repair: boolean;
  };
}
