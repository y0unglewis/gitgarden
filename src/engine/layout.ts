import { getSpriteMeta, type SpriteId } from "@/assets/registry";
import type { SceneEntity } from "./scene-types";
import { SCENE_HEIGHT, SCENE_WIDTH } from "./tilemap";

export interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlacementSlot {
  id: string;
  x: number;
  y: number;
  flipX?: boolean;
}

/** Hard bounded caps to keep the expanded 960px neighborhood lively without clutter */
export const SCENE_CAPS = {
  MAX_SEATED: 7,
  MAX_STANDING: 3,
  MAX_VEHICLES: 6,
  MAX_PEDESTRIANS: 4,
  MAX_SEATING_CLUSTERS: 5,
} as const;

/** Sidewalk seating clusters cleanly distributed along Cà Phê Hẻm frontage (y=404..414) */
export const SEATING_CLUSTERS: readonly PlacementSlot[] = [
  { id: "seat_1", x: 356, y: 406 },
  { id: "seat_2", x: 408, y: 412 },
  { id: "seat_3", x: 462, y: 412 },
  { id: "seat_4", x: 516, y: 406 },
  { id: "seat_5", x: 572, y: 410 },
];

/** Standing slots across café takeaway, bánh mì cart, and grocery shop */
export const STANDING_SLOTS: readonly PlacementSlot[] = [
  { id: "stand_cafe", x: 440, y: 394, flipX: false },
  { id: "stand_banhmi", x: 264, y: 394, flipX: false },
  { id: "stand_taphoa", x: 186, y: 394, flipX: false },
];

/** Curbside parked vehicle slots distributed across the full 960px street lane */
export const VEHICLE_SLOTS: readonly PlacementSlot[] = [
  { id: "veh_1", x: 96, y: 462, flipX: false },
  { id: "veh_2", x: 224, y: 464, flipX: false },
  { id: "veh_3", x: 368, y: 462, flipX: false },
  { id: "veh_4", x: 504, y: 464, flipX: true },
  { id: "veh_5", x: 632, y: 462, flipX: true },
  { id: "veh_6", x: 896, y: 462, flipX: true },
];

/** Lower street pedestrian corridor slots (including HCMUTE gate approach) */
export const PEDESTRIAN_SLOTS: readonly PlacementSlot[] = [
  { id: "ped_1", x: 146, y: 500, flipX: false },
  { id: "ped_2", x: 344, y: 504, flipX: true },
  { id: "ped_3", x: 604, y: 502, flipX: true },
  { id: "ped_4", x: 822, y: 496, flipX: true },
];

export function getEntityFootprint(entity: SceneEntity): RectBox | null {
  const meta = getSpriteMeta(entity.spriteId as SpriteId);
  if (!meta?.footprint) return null;
  return {
    x: entity.x + meta.footprint.offsetX,
    y: entity.y + meta.footprint.offsetY,
    w: meta.footprint.w,
    h: meta.footprint.h,
  };
}

export function rectsOverlap(a: RectBox, b: RectBox): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/**
 * Validates that all footprint-bearing dynamic entities stay inside the world
 * and do not illegally overlap each other (excluding intentionally grouped
 * table+customer clusters and counter+owner pairs).
 */
export function validateScenePlacements(entities: readonly SceneEntity[]): {
  valid: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  const checked: Array<{ entity: SceneEntity; box: RectBox }> = [];

  for (const entity of entities) {
    if (entity.renderPass !== "ySorted") continue;
    if (entity.x < 0 || entity.x > SCENE_WIDTH || entity.y < 0 || entity.y > SCENE_HEIGHT) {
      issues.push(`Entity "${entity.id}" anchor (${entity.x},${entity.y}) is out of scene bounds`);
    }
    const box = getEntityFootprint(entity);
    if (box) {
      checked.push({ entity, box });
    }
  }

  for (let i = 0; i < checked.length; i++) {
    for (let j = i + 1; j < checked.length; j++) {
      const a = checked[i]!;
      const b = checked[j]!;
      if (a.entity.groupId && a.entity.groupId === b.entity.groupId) continue;
      if (rectsOverlap(a.box, b.box)) {
        issues.push(
          `Overlap detected between "${a.entity.id}" (${a.box.x},${a.box.y},${a.box.w}x${a.box.h}) and "${b.entity.id}" (${b.box.x},${b.box.y},${b.box.w}x${b.box.h})`,
        );
      }
    }
  }

  return { valid: issues.length === 0, issues };
}
