import { getSpriteMeta, type SpriteId } from "@/assets/registry";
import type { Point } from "./types";

/** Sidewalk corridors keeping pedestrians strictly on the wide terrazzo sidewalk (y=348..430) */
export const UPPER_SIDEWALK_Y = 390;
export const OUTER_SIDEWALK_Y = 426;
export const SIDEWALK_MAX_Y = 432;
export const ROADWAY_MIN_Y = 444;
export const WEST_SPAWN_X = -24;
export const EAST_SPAWN_X = 984;

/** Road traffic lane Y coordinates inside the concrete roadway (below parked curb vehicles at y=462..464) */
export const ROAD_LANES = {
  west: { y: 482, spawnX: 1008, despawnX: -48, dir: -1 as const, flipX: true },
  east: { y: 504, spawnX: -48, despawnX: 1008, dir: 1 as const, flipX: false },
} as const;

export const TRAFFIC_SPRITE_IDS: readonly SpriteId[] = [
  "traffic_motorbike_a",
  "traffic_motorbike_b",
  "traffic_delivery_rider",
  "traffic_cyclist",
] as const;

export interface TrafficLaneClearanceIssue {
  lane: string;
  spriteId: SpriteId;
  laneY: number;
  topY: number;
  bottomY: number;
  reason: string;
}

/**
 * Validates that every rendered traffic sprite traveling on each lane stays strictly
 * below the sidewalk boundary (`SIDEWALK_MAX_Y`) and within vertical world bounds.
 */
export function validateTrafficLaneClearance(
  lanes: Readonly<Record<string, { y: number }>>,
  spriteIds: readonly SpriteId[] = TRAFFIC_SPRITE_IDS,
  sidewalkMaxY: number = SIDEWALK_MAX_Y,
  sceneHeight: number = 540,
): { valid: boolean; issues: TrafficLaneClearanceIssue[] } {
  const issues: TrafficLaneClearanceIssue[] = [];

  for (const [laneName, lane] of Object.entries(lanes)) {
    for (const spriteId of spriteIds) {
      const meta = getSpriteMeta(spriteId);
      const topY = lane.y - meta.anchorY;
      const bottomY = topY + meta.h;

      if (lane.y <= sidewalkMaxY) {
        issues.push({
          lane: laneName,
          spriteId,
          laneY: lane.y,
          topY,
          bottomY,
          reason: `Lane anchor y=${lane.y} overlaps sidewalk (max ${sidewalkMaxY})`,
        });
      } else if (topY <= sidewalkMaxY) {
        issues.push({
          lane: laneName,
          spriteId,
          laneY: lane.y,
          topY,
          bottomY,
          reason: `Rendered sprite topY=${topY} encroaches onto sidewalk (max ${sidewalkMaxY})`,
        });
      }

      if (bottomY > sceneHeight) {
        issues.push({
          lane: laneName,
          spriteId,
          laneY: lane.y,
          topY,
          bottomY,
          reason: `Rendered sprite bottomY=${bottomY} clips past scene height ${sceneHeight}`,
        });
      }
    }
  }

  return { valid: issues.length === 0, issues };
}

/** Named storefront interaction points & worker anchors */
export const INTERACTION_SLOTS = {
  // Komorebi Bookshop (木漏れ日)
  komorebi_owner_spot: { id: "komorebi_owner_spot", x: 84, y: 368, kind: "worker" as const },
  komorebi_bench_seat: { id: "komorebi_bench_seat", x: 72, y: 376, kind: "read" as const },
  komorebi_browse: { id: "komorebi_browse", x: 40, y: 374, kind: "browse" as const },
  komorebi_door: { id: "komorebi_door", x: 84, y: 362, kind: "enter" as const },

  // Tiệm Tạp Hóa (grocery)
  taphoa_owner_spot: { id: "taphoa_owner_spot", x: 184, y: 362, kind: "worker" as const },
  taphoa_browse_1: { id: "taphoa_browse_1", x: 174, y: 378, kind: "shop" as const },
  taphoa_browse_2: { id: "taphoa_browse_2", x: 204, y: 378, kind: "shop" as const },

  // Xe Bánh Mì cart
  banhmi_vendor_spot: { id: "banhmi_vendor_spot", x: 296, y: 364, kind: "worker" as const },
  banhmi_queue_1: { id: "banhmi_queue_1", x: 266, y: 382, kind: "queue" as const },
  banhmi_queue_2: { id: "banhmi_queue_2", x: 250, y: 384, kind: "queue" as const },

  // Cà Phê Hẻm
  cafe_barista_spot: { id: "cafe_barista_spot", x: 440, y: 356, kind: "worker" as const },

  // Tiệm Sửa Xe
  suaxe_mechanic_spot: { id: "suaxe_mechanic_spot", x: 588, y: 372, kind: "worker" as const },
  suaxe_repair_customer: { id: "suaxe_repair_customer", x: 566, y: 380, kind: "wait" as const },

  // HCMUTE University entrance
  hcmute_gate_inside: { id: "hcmute_gate_inside", x: 840, y: 354, kind: "enter" as const },
  hcmute_gate_threshold: { id: "hcmute_gate_threshold", x: 840, y: 374, kind: "enter" as const },
  hcmute_wait_1: { id: "hcmute_wait_1", x: 814, y: 382, kind: "wait" as const },
  hcmute_wait_2: { id: "hcmute_wait_2", x: 866, y: 382, kind: "wait" as const },
} as const;

export type InteractionSlotId = keyof typeof INTERACTION_SLOTS;

/** Fixed animal resting spots around the neighborhood (never depend on contributions) */
export const CAT_SPOTS: readonly { id: string; x: number; y: number }[] = [
  { id: "cat_hem18", x: 686, y: 374 },
  { id: "cat_res17", x: 288, y: 394 },
  { id: "cat_cafe_edge", x: 544, y: 392 },
  { id: "cat_komorebi", x: 112, y: 384 },
];

export const DOG_SPOTS: readonly { id: string; x: number; y: number }[] = [
  { id: "dog_komorebi", x: 56, y: 386 },
  { id: "dog_taphoa", x: 146, y: 388 },
  { id: "dog_suaxe", x: 642, y: 386 },
];

/** Wire & rooftop bird perches aligned to wire_1 sag curve (x=0..750, y0=152, y1=150, sag=9) */
export function wire1YAt(x: number): number {
  const clamped = Math.max(0, Math.min(750, x));
  const t = clamped / 750;
  return Math.round(152 - 2 * t + Math.sin(t * Math.PI) * 9);
}

export const BIRD_PERCHES: readonly { id: string; x: number; y: number }[] = [
  { id: "perch_wire_left", x: 190, y: wire1YAt(190) },
  { id: "perch_wire_mid", x: 388, y: wire1YAt(388) },
  { id: "perch_wire_right", x: 586, y: wire1YAt(586) },
  { id: "perch_roof_cafe", x: 468, y: 222 },
  { id: "perch_hcmute_arch", x: 840, y: 268 },
];

/** Leaf spawn anchors above Komorebi tree & HCMUTE landscaped trees */
export const LEAF_ORIGINS: readonly Point[] = [
  { x: 38, y: 320 },
  { x: 54, y: 328 },
  { x: 752, y: 288 },
  { x: 928, y: 292 },
];

function clampSidewalkY(y: number): number {
  return Math.max(354, Math.min(SIDEWALK_MAX_Y, y));
}

/**
 * Pure sidewalk-only path builder keeping every pedestrian strictly between
 * building thresholds (y >= 354) and the outer sidewalk curb (y <= SIDEWALK_MAX_Y).
 * Pedestrians never walk inside the vehicle roadway (y >= ROADWAY_MIN_Y).
 */
export function computeSidewalkPath(from: Point, to: Point): Point[] {
  const safeFromY = clampSidewalkY(from.y);
  const safeToY = clampSidewalkY(to.y);
  const corridorY = Math.abs(safeFromY - OUTER_SIDEWALK_Y) <= 10 || Math.abs(safeToY - OUTER_SIDEWALK_Y) <= 10
    ? OUTER_SIDEWALK_Y
    : UPPER_SIDEWALK_Y;
  const points: Point[] = [];

  if (Math.abs(safeFromY - corridorY) > 4) {
    points.push({ x: from.x, y: corridorY });
  }
  if (Math.abs(to.x - from.x) > 4) {
    points.push({ x: to.x, y: corridorY });
  }
  points.push({ x: to.x, y: safeToY });
  return points;
}
