import type { LightingMode } from "@/engine/scene-types";
import type { HdSpriteId } from "./hd-registry";

export type HdVehicleSpriteId =
  | "hd_rider_scooter"
  | "hd_rider_delivery"
  | "hd_city_bus_closed"
  | "hd_city_bus_open";

export interface HdVehicleShadowSpec {
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
}

export interface HdVehicleRig {
  /** Native facing direction in unmirrored sprite sheet space (1 = east/right, -1 = west/left). */
  native: 1 | -1;
  /** Front headlight lens offset [dx, dy] from sprite anchor in unmirrored pixel space. */
  head: readonly [number, number];
  /** Rear tail lamp offset [dx, dy] from sprite anchor in unmirrored pixel space. */
  tail: readonly [number, number];
  /** Longitudinal half-footprint in logical pixels for collision/spacing checks. */
  halfLength: number;
  /** Grounded contact shadow dimensions relative to anchor [x, y]. */
  shadow: HdVehicleShadowSpec;
}

/**
 * Pixel-verified vehicle sprite metadata.
 * Offsets are measured directly on the packed PNG sprite sheets relative to each sprite's anchor:
 * - hd_rider_scooter (anchor [48, 93]): head local (76, 37) bright glass, tail local (7, 63) red lamp.
 * - hd_rider_delivery (anchor [48, 95]): head local (77, 52) headlight cowl, tail local (7, 60) red lamp.
 * - hd_city_bus_* (anchor [102, 82]): head local (7, 64) glowing lens, tail local (202, 55) taillight cluster.
 */
export const HD_VEHICLE_RIGS: Readonly<Record<HdVehicleSpriteId, HdVehicleRig>> = {
  hd_rider_scooter: {
    native: 1,
    head: [28, -56],
    tail: [-41, -30],
    halfLength: 44,
    shadow: { width: 78, height: 7, offsetX: 2, offsetY: 1 },
  },
  hd_rider_delivery: {
    native: 1,
    head: [29, -43],
    tail: [-41, -35],
    halfLength: 45,
    shadow: { width: 80, height: 7, offsetX: 2, offsetY: 1 },
  },
  hd_city_bus_closed: {
    native: -1,
    head: [-95, -18],
    tail: [100, -27],
    halfLength: 98,
    shadow: { width: 186, height: 10, offsetX: 0, offsetY: 2 },
  },
  hd_city_bus_open: {
    native: -1,
    head: [-95, -18],
    tail: [100, -27],
    halfLength: 98,
    shadow: { width: 186, height: 10, offsetX: 0, offsetY: 2 },
  },
};

export function getHdVehicleRig(spriteId: string): HdVehicleRig | null {
  if (Object.prototype.hasOwnProperty.call(HD_VEHICLE_RIGS, spriteId)) {
    return HD_VEHICLE_RIGS[spriteId as HdVehicleSpriteId];
  }
  return null;
}

export function isHdVehicleSpriteId(spriteId: string): spriteId is HdVehicleSpriteId {
  return getHdVehicleRig(spriteId) !== null;
}

export function getHdVehicleHalfLength(spriteId: HdSpriteId | string): number {
  return getHdVehicleRig(spriteId)?.halfLength ?? 44;
}

export interface HdVehicleLamps {
  forward: 1 | -1;
  head: { x: number; y: number };
  tail: { x: number; y: number };
}

export function vehicleLamps(e: {
  spriteId: string;
  x: number;
  y: number;
  flipX?: boolean;
}): HdVehicleLamps | null {
  const rig = getHdVehicleRig(e.spriteId);
  if (!rig) return null;
  const mirror = e.flipX ? -1 : 1;
  const at = ([dx, dy]: readonly [number, number]) => ({
    x: Math.round(e.x + dx * mirror),
    y: Math.round(e.y + dy),
  });
  return {
    forward: (rig.native * mirror) as 1 | -1,
    head: at(rig.head),
    tail: at(rig.tail),
  };
}

/**
 * Computes the renderer transform for the west-pointing `hd_headlight_cone` sprite
 * so its apex stays strictly pinned to the headlight lens regardless of native facing or mirror state.
 */
export function computeHeadlightTransform(
  entity: { spriteId: string; x: number; y: number; flipX?: boolean },
  coneAnchorX: number,
  coneAnchorY: number,
): { tx: number; ty: number; scaleX: 1 | -1; drawX: number; drawY: number; forward: 1 | -1 } | null {
  const lamps = vehicleLamps(entity);
  if (!lamps) return null;
  return {
    tx: lamps.head.x,
    ty: lamps.head.y,
    scaleX: (-lamps.forward) as 1 | -1,
    drawX: -coneAnchorX,
    drawY: -coneAnchorY,
    forward: lamps.forward,
  };
}

/**
 * Computes a grounded 2-tier directional contact shadow aligned cleanly beneath a vehicle's wheelbase.
 */
export function computeVehicleShadowRect(
  entity: { spriteId: string; x: number; y: number; flipX?: boolean },
  lightingMode: LightingMode,
): { x: number; y: number; w: number; h: number; coreX: number; coreY: number; coreW: number; coreH: number } | null {
  const rig = getHdVehicleRig(entity.spriteId);
  if (!rig) return null;
  const mirror = entity.flipX ? -1 : 1;
  const dirShift =
    lightingMode === "dawn" ? -4 : lightingMode === "dusk" ? 5 : lightingMode === "day" ? 2 : 0;
  const centerX = entity.x + rig.shadow.offsetX * mirror + dirShift;
  const baseY = entity.y + rig.shadow.offsetY;
  const w = rig.shadow.width;
  const h = rig.shadow.height;
  const coreW = Math.max(24, w - 12);
  const coreH = Math.max(3, Math.floor(h * 0.58));
  return {
    x: Math.round(centerX - w / 2),
    y: Math.round(baseY - Math.floor(h / 2)),
    w,
    h,
    coreX: Math.round(centerX - coreW / 2),
    coreY: Math.round(baseY - Math.floor(coreH / 2)),
    coreW,
    coreH,
  };
}
