import type { Point } from "./types";

/** Sidewalk & lower walkway Y corridors keeping pedestrians clear of buildings & active road lanes */
export const UPPER_SIDEWALK_Y = 390;
export const LOWER_WALKWAY_Y = 506;
export const WEST_SPAWN_X = -24;
export const EAST_SPAWN_X = 984;

/** Road traffic lane Y coordinates & offscreen spawn/despawn margins */
export const ROAD_LANES = {
  west: { y: 468, spawnX: 1008, despawnX: -48, dir: -1 as const, flipX: true },
  east: { y: 492, spawnX: -48, despawnX: 1008, dir: 1 as const, flipX: false },
} as const;

/** Designated crosswalk X positions for crossing between lower walkway and storefront sidewalk */
export const CROSSWALK_XS: readonly number[] = [246, 688, 840];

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

function nearestCrosswalkX(x: number): number {
  let best = CROSSWALK_XS[0]!;
  let bestDist = Math.abs(x - best);
  for (let i = 1; i < CROSSWALK_XS.length; i++) {
    const cx = CROSSWALK_XS[i]!;
    const d = Math.abs(x - cx);
    if (d < bestDist) {
      bestDist = d;
      best = cx;
    }
  }
  return best;
}

/**
 * Pure sidewalk-aware path builder that keeps pedestrians strictly outside
 * building interiors (`y >= 354`) and uses designated crosswalks when transitioning
 * between the storefront sidewalk and the lower walkway.
 */
export function computeSidewalkPath(from: Point, to: Point): Point[] {
  const fromLower = from.y >= 445;
  const toLower = to.y >= 445;
  const points: Point[] = [];

  if (fromLower === toLower) {
    const corridorY = fromLower ? LOWER_WALKWAY_Y : UPPER_SIDEWALK_Y;
    if (Math.abs(from.y - corridorY) > 6) {
      points.push({ x: from.x, y: corridorY });
    }
    if (Math.abs(to.x - from.x) > 4) {
      points.push({ x: to.x, y: corridorY });
    }
    points.push({ x: to.x, y: Math.max(354, to.y) });
    return points;
  }

  const crossX = nearestCrosswalkX((from.x + to.x) / 2);
  const startCorridorY = fromLower ? LOWER_WALKWAY_Y : UPPER_SIDEWALK_Y;
  const endCorridorY = toLower ? LOWER_WALKWAY_Y : UPPER_SIDEWALK_Y;

  points.push({ x: from.x, y: startCorridorY });
  points.push({ x: crossX, y: startCorridorY });
  points.push({ x: crossX, y: endCorridorY });
  points.push({ x: to.x, y: endCorridorY });
  points.push({ x: to.x, y: Math.max(354, to.y) });
  return points;
}
