import type { SpriteId } from "@/assets/registry";
import type { ActivityTier } from "@/domain/activity/classify";
import type { LightingPeriod } from "@/domain/time/local-time";
import type { SceneSeeds } from "./seed";
import type { GroundTilePlacement } from "./tilemap";

export type LightingMode = LightingPeriod;
export type RenderPass = "architecture" | "ySorted" | "overhead";

export interface SceneEntity {
  id: string;
  spriteId: SpriteId;
  category: "architecture" | "prop" | "vehicle" | "character" | "detail" | "fx" | "emissive";
  renderPass: RenderPass;
  x: number;
  y: number;
  sortY: number;
  layerOrder: number;
  subOrder?: number;
  flipX?: boolean;
  groupId?: string;
  /** Optional explicit static animation frame lock (e.g. stopped fan when closed) */
  staticFrame?: number;
  /** Optional phase offset in ms so idle animations don't pulse in lockstep */
  animOffsetMs?: number;
  /** If true, sprite is only drawn during night lighting mode */
  nightOnly?: boolean;
  /** If true, sprite is only drawn during day lighting mode (e.g. Komorebi dappled sunlight) */
  dayOnly?: boolean;
}

export interface OverheadWire {
  id: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  sag: number;
  color: string;
  thickness: 1 | 2;
}

export interface LightSource {
  id: string;
  x: number;
  y: number;
  radius: number;
  color: string;
  intensity: number;
  kind: "bulb" | "lantern" | "streetlamp" | "window" | "garland" | "shopfront" | "cart" | "alley";
  flickerPhase: number;
}

export interface InteractiveSpot {
  id: "noticeboard";
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SceneWaypoint {
  id: string;
  kind: "campus_entry" | "campus_exit" | "bike_parking" | "shop_entry" | "alley_mouth" | "street_edge";
  x: number;
  y: number;
}

export interface AlleySceneModel {
  width: number;
  height: number;
  tileSize: number;
  lightingMode: LightingMode;
  activityTier: ActivityTier;
  hasLongStreak: boolean;
  cafeOpen: boolean;
  room17Lit: boolean;
  seed: number;
  seeds: SceneSeeds;
  moodCaption: string;
  moodVietnamese: string;
  counts: {
    seatedCustomers: number;
    standingCustomers: number;
    vehicles: number;
    pedestrians: number;
    totalCharacters: number;
  };
  tiles: GroundTilePlacement[];
  wires: OverheadWire[];
  entities: SceneEntity[];
  lights: LightSource[];
  interactiveSpots: InteractiveSpot[];
  waypoints: SceneWaypoint[];
}
