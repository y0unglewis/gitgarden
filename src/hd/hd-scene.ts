import { classifyActivity, DEFAULT_ACTIVITY_THRESHOLDS, type ActivityTier } from "@/domain/activity/classify";
import type { ActivityProfile } from "@/domain/activity/schema";
import { createRng } from "@/engine/prng";
import type { LightingMode, OverheadWire } from "@/engine/scene-types";
import { deriveSceneSeeds, type SceneSeeds } from "@/engine/seed";
import {
  getHdSpriteMeta,
  HD_BUILDING_LINE_Y,
  HD_SIDEWALK_MAX_Y,
  HD_WORLD_HEIGHT,
  HD_WORLD_WIDTH,
  type HdSpriteId,
} from "./hd-registry";

export type HdRenderPass =
  | "background"
  | "architecture"
  | "ySorted"
  | "overhead"
  | "foreground";

export interface HdSceneEntity {
  id: string;
  spriteId: HdSpriteId;
  category: "background" | "architecture" | "prop" | "character" | "vehicle" | "animal" | "fx" | "foreground";
  renderPass: HdRenderPass;
  x: number;
  y: number;
  sortY: number;
  layerOrder: number;
  flipX?: boolean;
  staticFrame?: number;
  animOffsetMs?: number;
  scale?: number;
}

export interface HdLightSource {
  id: string;
  x: number;
  y: number;
  radius: number;
  color: string;
  intensity: number;
  kind: "interior" | "pendant" | "window" | "streetlamp" | "cart" | "road_reflection";
  flickerPhase: number;
  scaleY?: number;
}

export interface HdTableSlot {
  id: string;
  x: number;
  y: number;
  leftSeatX: number;
  rightSeatX: number;
  seatY: number;
}

export interface HdRoadLane {
  y: number;
  spawnX: number;
  despawnX: number;
  dir: 1 | -1;
  flipX: boolean;
}

export const HD_ROAD_LANES: Readonly<Record<"west" | "east", HdRoadLane>> = {
  west: { y: 762, spawnX: 1520, despawnX: -96, dir: -1, flipX: true },
  east: { y: 796, spawnX: -96, despawnX: 1520, dir: 1, flipX: false },
};

export const HD_VEHICLE_SPRITE_IDS: readonly HdSpriteId[] = [
  "hd_rider_scooter",
  "hd_rider_delivery",
] as const;

/**
 * Validates that every HD traffic sprite on each lane stays strictly below
 * the sidewalk boundary (`HD_SIDEWALK_MAX_Y`) with room for rider helmets.
 */
export function validateHdTrafficClearance(
  lanes: Readonly<Record<string, { y: number }>>,
  spriteIds: readonly HdSpriteId[] = HD_VEHICLE_SPRITE_IDS,
  sidewalkMaxY: number = HD_SIDEWALK_MAX_Y,
  worldHeight: number = HD_WORLD_HEIGHT,
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];
  for (const [laneName, lane] of Object.entries(lanes)) {
    for (const spriteId of spriteIds) {
      const meta = getHdSpriteMeta(spriteId);
      const topY = lane.y - meta.anchorY;
      const bottomY = topY + meta.h;
      if (topY <= sidewalkMaxY) {
        issues.push(
          `Lane "${laneName}" sprite "${spriteId}" topY=${topY} encroaches sidewalkMaxY=${sidewalkMaxY}`,
        );
      }
      if (bottomY > worldHeight) {
        issues.push(
          `Lane "${laneName}" sprite "${spriteId}" bottomY=${bottomY} exceeds worldHeight=${worldHeight}`,
        );
      }
    }
  }
  return { valid: issues.length === 0, issues };
}

export interface HdSeatSlot {
  id: string;
  tableId: string;
  side: "left" | "right";
  x: number;
  y: number;
  stoolSpriteId: "hd_stool_red" | "hd_stool_blue";
  occupied: boolean;
  occupantSpriteId?: "hd_customer_student_sit" | "hd_customer_hoodie_sit";
  facing: "left" | "right";
}

export const HD_WALKER_LANE_Y = { west: 642, east: 648 } as const;

export const HD_TABLE_SLOTS: readonly HdTableSlot[] = [
  { id: "hd_tbl_1", x: 520, y: 614, leftSeatX: 468, rightSeatX: 572, seatY: 616 },
  { id: "hd_tbl_2", x: 690, y: 616, leftSeatX: 638, rightSeatX: 742, seatY: 618 },
  { id: "hd_tbl_3", x: 856, y: 614, leftSeatX: 804, rightSeatX: 908, seatY: 616 },
] as const;

export const HD_CAFE_CENTER_X = 720;
export const HD_COUNTER_POS = { x: 685, y: 538 };
export const HD_BARISTA_POS = { x: 682, y: 534 };
export const HD_BANHMI_POS = { x: 978, y: 584 };
export const HD_POLE_POS = { x: 1126, y: 586 };

export interface HdSceneModel {
  width: number;
  height: number;
  lightingMode: LightingMode;
  activityTier: ActivityTier;
  hasLongStreak: boolean;
  cafeOpen: boolean;
  seed: number;
  seeds: SceneSeeds;
  moodCaption: string;
  moodVietnamese: string;
  activeTableIds: string[];
  seats: HdSeatSlot[];
  wires: OverheadWire[];
  entities: HdSceneEntity[];
  lights: HdLightSource[];
}

export function sortHdEntities(entities: readonly HdSceneEntity[]): HdSceneEntity[] {
  return [...entities].sort((a, b) => {
    if (a.sortY !== b.sortY) return a.sortY - b.sortY;
    if (a.layerOrder !== b.layerOrder) return a.layerOrder - b.layerOrder;
    return a.id.localeCompare(b.id);
  });
}

function buildOverheadWires(): OverheadWire[] {
  return [
    { id: "hd_wire_1", x0: 0, y0: 274, x1: 1126, y1: 374, sag: 28, color: "#2d2834", thickness: 2 },
    { id: "hd_wire_2", x0: 0, y0: 288, x1: 1126, y1: 382, sag: 22, color: "#3b3544", thickness: 1 },
    { id: "hd_wire_3", x0: 1126, y0: 376, x1: 1440, y1: 318, sag: 16, color: "#2d2834", thickness: 2 },
    { id: "hd_wire_4", x0: 1126, y0: 386, x1: 1440, y1: 332, sag: 12, color: "#3b3544", thickness: 1 },
  ];
}

/**
 * Pure deterministic builder for the Phase 2.1A flagship HD Cà Phê Hẻm prototype (`1440x810`).
 * Reuses `classifyActivity` and `deriveSceneSeeds` so contribution logic & daily variation stay unified.
 */
export function buildHdCafeScene(
  activity: ActivityProfile,
  options: { lightingMode?: LightingMode; calendarDate?: string } = {},
): HdSceneModel {
  const lightingMode: LightingMode = options.lightingMode ?? "day";
  const classification = classifyActivity(activity, DEFAULT_ACTIVITY_THRESHOLDS);
  const { tier, hasLongStreak } = classification;
  const calendarDate = options.calendarDate ?? activity.referenceTimestamp.slice(0, 10);

  const seeds = deriveSceneSeeds({
    username: activity.username,
    calendarDate,
    sceneVersion: "hd-cafe-v1",
    availability: activity.availability,
    recentContributionCount: activity.recentContributionCount,
    currentStreakDays: activity.currentStreakDays,
  });
  const rng = createRng(seeds.dailyEnvSeed);
  const cafeOpen = tier !== "quiet";

  const entities: HdSceneEntity[] = [
    // Background distant panoramic Saigon skyline (tucked low enough to eliminate sky slits)
    {
      id: "hd_bg_skyline",
      spriteId: "hd_skyline_strip",
      category: "background",
      renderPass: "background",
      x: 0,
      y: 472,
      sortY: 10,
      layerOrder: 0,
    },
    // Flanking Saigon weathered townhouses nestled continuously around Cà Phê Hẻm
    {
      id: "hd_arch_flank_left_far",
      spriteId: "hd_flank_left",
      category: "architecture",
      renderPass: "architecture",
      x: 112,
      y: HD_BUILDING_LINE_Y,
      sortY: 50,
      layerOrder: 0,
    },
    {
      id: "hd_arch_flank_left_mid",
      spriteId: "hd_flank_right",
      category: "architecture",
      renderPass: "architecture",
      x: 342,
      y: HD_BUILDING_LINE_Y,
      sortY: 51,
      layerOrder: 0,
    },
    // Flagship Cà Phê Hẻm facade (open interior vs corrugated roller shutter)
    {
      id: "hd_arch_cafe_flagship",
      spriteId: cafeOpen ? "hd_cafe_facade_open" : "hd_cafe_facade_quiet",
      category: "architecture",
      renderPass: "architecture",
      x: HD_CAFE_CENTER_X,
      y: HD_BUILDING_LINE_Y,
      sortY: 52,
      layerOrder: 1,
    },
    {
      id: "hd_arch_flank_right_mid",
      spriteId: "hd_flank_right",
      category: "architecture",
      renderPass: "architecture",
      x: 1084,
      y: HD_BUILDING_LINE_Y,
      sortY: 51,
      layerOrder: 0,
    },
    {
      id: "hd_arch_flank_right_far",
      spriteId: "hd_flank_left",
      category: "architecture",
      renderPass: "architecture",
      x: 1326,
      y: HD_BUILDING_LINE_Y,
      sortY: 50,
      layerOrder: 0,
    },

    // Persistent architectural & sidewalk storytelling props
    {
      id: "hd_prop_plant_left",
      spriteId: "hd_potted_plant",
      category: "prop",
      renderPass: "ySorted",
      x: 492,
      y: 576,
      sortY: 576,
      layerOrder: 0,
    },
    {
      id: "hd_prop_plant_right",
      spriteId: "hd_potted_plant",
      category: "prop",
      renderPass: "ySorted",
      x: 918,
      y: 576,
      sortY: 576,
      layerOrder: 0,
    },
    {
      id: "hd_prop_plant_flank",
      spriteId: "hd_potted_plant",
      category: "prop",
      renderPass: "ySorted",
      x: 244,
      y: 576,
      sortY: 576,
      layerOrder: 0,
    },
    {
      id: "hd_prop_utility_pole",
      spriteId: "hd_utility_pole",
      category: "prop",
      renderPass: "ySorted",
      x: HD_POLE_POS.x,
      y: HD_POLE_POS.y,
      sortY: HD_POLE_POS.y,
      layerOrder: 1,
    },

    // Curbside parked vehicles (along townhouse walls above pedestrian promenade)
    {
      id: "hd_veh_parked_bike",
      spriteId: "hd_parked_bicycle",
      category: "vehicle",
      renderPass: "ySorted",
      x: 1228,
      y: 600,
      sortY: 600,
      layerOrder: 1,
      flipX: true,
    },

    // Foreground tropical foliage framing bottom corners (always crisp occlusion depth)
    {
      id: "hd_fg_left_leaves",
      spriteId: "hd_fg_leaves",
      category: "foreground",
      renderPass: "foreground",
      x: 82,
      y: HD_WORLD_HEIGHT + 12,
      sortY: 990,
      layerOrder: 10,
    },
    {
      id: "hd_fg_right_flowers",
      spriteId: "hd_fg_flowers",
      category: "foreground",
      renderPass: "foreground",
      x: 1344,
      y: HD_WORLD_HEIGHT + 10,
      sortY: 991,
      layerOrder: 10,
    },
  ];

  const activeTableIds: string[] = [];
  const seats: HdSeatSlot[] = [];

  if (tier === "quiet") {
    entities.push(
      {
        id: "hd_prop_banhmi_closed",
        spriteId: "hd_banhmi_cart_closed",
        category: "prop",
        renderPass: "ySorted",
        x: HD_BANHMI_POS.x,
        y: HD_BANHMI_POS.y,
        sortY: HD_BANHMI_POS.y,
        layerOrder: 0,
      },
      {
        id: "hd_prop_stool_stack",
        spriteId: "hd_stool_stack",
        category: "prop",
        renderPass: "ySorted",
        x: 598,
        y: 594,
        sortY: 594,
        layerOrder: 0,
      },
      {
        id: "hd_prop_stool_stack_2",
        spriteId: "hd_stool_stack",
        category: "prop",
        renderPass: "ySorted",
        x: 642,
        y: 594,
        sortY: 594,
        layerOrder: 0,
      },
    );
  } else {
    // Open Cà Phê Hẻm single architectural counter occlusion mask, menu board, standing fan, coffee steam & Bánh Mì cart
    entities.push(
      {
        id: "hd_prop_cafe_counter",
        spriteId: "hd_cafe_counter_front",
        category: "prop",
        renderPass: "ySorted",
        x: HD_COUNTER_POS.x,
        y: HD_COUNTER_POS.y,
        sortY: 540,
        layerOrder: 1,
      },
      {
        id: "hd_fx_coffee_steam",
        spriteId: "hd_coffee_steam",
        category: "fx",
        renderPass: "ySorted",
        x: 696,
        y: 478,
        sortY: 542,
        layerOrder: 2,
      },
      {
        id: "hd_prop_chalkboard",
        spriteId: "hd_chalkboard_menu",
        category: "prop",
        renderPass: "ySorted",
        x: 516,
        y: 594,
        sortY: 594,
        layerOrder: 0,
      },
      {
        id: "hd_prop_standing_fan",
        spriteId: "hd_standing_fan",
        category: "prop",
        renderPass: "ySorted",
        x: 792,
        y: 586,
        sortY: 586,
        layerOrder: 0,
        staticFrame: tier === "unavailable" ? 0 : undefined,
      },
      {
        id: "hd_prop_banhmi_open",
        spriteId: "hd_banhmi_cart_open",
        category: "prop",
        renderPass: "ySorted",
        x: HD_BANHMI_POS.x,
        y: HD_BANHMI_POS.y,
        sortY: HD_BANHMI_POS.y,
        layerOrder: 0,
      },
      {
        id: "hd_veh_parked_scooter",
        spriteId: "hd_parked_scooter",
        category: "vehicle",
        renderPass: "ySorted",
        x: rng.next() > 0.5 ? 268 : 292,
        y: 600,
        sortY: 600,
        layerOrder: 1,
      },
    );

    const tableCount =
      tier === "unavailable"
        ? 1
        : tier === "low"
          ? 1
          : tier === "medium"
            ? 2
            : 3;

    const seatedGoal =
      tier === "unavailable"
        ? 0
        : tier === "low"
          ? 1
          : tier === "medium"
            ? 3
            : 6;

    const chosenTables =
      tableCount === 1
        ? [HD_TABLE_SLOTS[1]!]
        : tableCount === 2
          ? [HD_TABLE_SLOTS[0]!, HD_TABLE_SLOTS[2]!]
          : [...HD_TABLE_SLOTS];

    let assignedSeats = 0;
    for (let i = 0; i < chosenTables.length; i++) {
      const slot = chosenTables[i]!;
      activeTableIds.push(slot.id);
      entities.push({
        id: `${slot.id}_table`,
        spriteId: "hd_steel_table",
        category: "prop",
        renderPass: "ySorted",
        x: slot.x,
        y: slot.y,
        sortY: slot.y,
        layerOrder: 0,
      });

      const leftOccupied = assignedSeats < seatedGoal;
      if (leftOccupied) assignedSeats++;
      const leftSeat: HdSeatSlot = {
        id: `${slot.id}_seat_l`,
        tableId: slot.id,
        side: "left",
        x: slot.leftSeatX,
        y: slot.seatY,
        stoolSpriteId: i % 2 === 0 ? "hd_stool_red" : "hd_stool_blue",
        occupied: leftOccupied,
        occupantSpriteId: leftOccupied
          ? i % 2 === 0
            ? "hd_customer_student_sit"
            : "hd_customer_hoodie_sit"
          : undefined,
        facing: "right",
      };
      seats.push(leftSeat);

      const rightOccupied = assignedSeats < seatedGoal;
      if (rightOccupied) assignedSeats++;
      const rightSeat: HdSeatSlot = {
        id: `${slot.id}_seat_r`,
        tableId: slot.id,
        side: "right",
        x: slot.rightSeatX,
        y: slot.seatY,
        stoolSpriteId: i % 2 === 0 ? "hd_stool_blue" : "hd_stool_red",
        occupied: rightOccupied,
        occupantSpriteId: rightOccupied
          ? i % 2 === 0
            ? "hd_customer_hoodie_sit"
            : "hd_customer_student_sit"
          : undefined,
        facing: "left",
      };
      seats.push(rightSeat);

      // Emit standalone stool prop ONLY when seat is unoccupied; occupied seats own their baked stool
      for (const seat of [leftSeat, rightSeat]) {
        if (!seat.occupied) {
          entities.push({
            id: `${seat.id}_stool`,
            spriteId: seat.stoolSpriteId,
            category: "prop",
            renderPass: "ySorted",
            x: seat.x,
            y: seat.y,
            sortY: seat.y - 2,
            layerOrder: 0,
          });
        }
      }
    }

    if (hasLongStreak) {
      entities.push({
        id: "hd_streak_extra_plant",
        spriteId: "hd_potted_plant",
        category: "prop",
        renderPass: "ySorted",
        x: 446,
        y: 590,
        sortY: 590,
        layerOrder: 0,
      });
    }
  }

  // Distinct local light sources separated from ambient grading (including wet-asphalt reflections)
  const lights: HdLightSource[] = [
    {
      id: "hd_light_cafe_interior",
      x: 696,
      y: 486,
      radius: cafeOpen ? 210 : 72,
      color: "#ffca6e",
      intensity: cafeOpen ? 0.92 : 0.24,
      kind: "interior",
      flickerPhase: 0.4,
      scaleY: 0.72,
    },
    {
      id: "hd_light_cafe_pendant_l",
      x: 626,
      y: 432,
      radius: cafeOpen ? 105 : 42,
      color: "#ffd98a",
      intensity: cafeOpen ? 0.85 : 0.2,
      kind: "pendant",
      flickerPhase: 1.1,
    },
    {
      id: "hd_light_cafe_pendant_r",
      x: 758,
      y: 432,
      radius: cafeOpen ? 105 : 42,
      color: "#ffd98a",
      intensity: cafeOpen ? 0.85 : 0.2,
      kind: "pendant",
      flickerPhase: 2.3,
    },
    {
      id: "hd_light_cafe_upper_win",
      x: 656,
      y: 268,
      radius: 92,
      color: "#ffcf78",
      intensity: cafeOpen ? 0.72 : 0.32,
      kind: "window",
      flickerPhase: 1.7,
    },
    {
      id: "hd_light_flank_left_win",
      x: 132,
      y: 356,
      radius: 74,
      color: "#ffbe70",
      intensity: 0.56,
      kind: "window",
      flickerPhase: 0.9,
    },
    {
      id: "hd_light_flank_right_win",
      x: 1042,
      y: 344,
      radius: 74,
      color: "#9ae4e6",
      intensity: 0.42,
      kind: "window",
      flickerPhase: 2.8,
    },
    {
      id: "hd_light_banhmi_cart",
      x: HD_BANHMI_POS.x,
      y: 520,
      radius: cafeOpen ? 86 : 28,
      color: "#ffd684",
      intensity: cafeOpen ? 0.74 : 0.14,
      kind: "cart",
      flickerPhase: 1.5,
    },
    {
      id: "hd_light_streetlamp",
      x: HD_POLE_POS.x + 28,
      y: 348,
      radius: 175,
      color: "#ffda8c",
      intensity: 0.96,
      kind: "streetlamp",
      flickerPhase: 2.2,
    },
    // Wet-asphalt reflection streaks along roadway (active at Dusk & Night)
    {
      id: "hd_refl_cafe",
      x: 696,
      y: 734,
      radius: cafeOpen ? 230 : 80,
      color: "#ffbe68",
      intensity: cafeOpen ? 0.58 : 0.12,
      kind: "road_reflection",
      flickerPhase: 0.2,
      scaleY: 0.18,
    },
    {
      id: "hd_refl_lamp",
      x: HD_POLE_POS.x + 20,
      y: 742,
      radius: 150,
      color: "#ffd884",
      intensity: 0.62,
      kind: "road_reflection",
      flickerPhase: 2.0,
      scaleY: 0.2,
    },
  ];

  return {
    width: HD_WORLD_WIDTH,
    height: HD_WORLD_HEIGHT,
    lightingMode,
    activityTier: tier,
    hasLongStreak,
    cafeOpen,
    seed: seeds.masterSeed,
    seeds,
    moodCaption: classification.summaryLabel,
    moodVietnamese: classification.moodVietnamese,
    activeTableIds,
    seats,
    wires: buildOverheadWires(),
    entities: sortHdEntities(entities),
    lights,
  };
}
