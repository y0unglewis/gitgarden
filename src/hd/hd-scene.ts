import { classifyActivity, DEFAULT_ACTIVITY_THRESHOLDS, type ActivityTier } from "@/domain/activity/classify";
import type { ActivityProfile } from "@/domain/activity/schema";
import { createRng } from "@/engine/prng";
import type { InteractiveSpot, LightingMode, OverheadWire } from "@/engine/scene-types";
import { deriveSceneSeeds, type SceneSeeds } from "@/engine/seed";
import {
  getHdSpriteMeta,
  HD_BUILDING_LINE_Y,
  HD_SIDEWALK_MAX_Y,
  HD_WORLD_HEIGHT,
  HD_WORLD_WIDTH,
  type HdSpriteId,
} from "./hd-registry";
import { HD_BUS_BAY_LANE, HD_BUS_STOP_ANCHOR } from "./hd-residents";

export type HdRenderPass =
  | "background"
  | "architecture"
  | "ySorted"
  | "overhead"
  | "foreground";

export interface HdSceneEntity {
  id: string;
  spriteId: HdSpriteId;
  category:
    | "background"
    | "architecture"
    | "prop"
    | "character"
    | "vehicle"
    | "animal"
    | "fx"
    | "foreground";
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

export interface HdRoadLane {
  y: number;
  spawnX: number;
  despawnX: number;
  dir: 1 | -1;
  flipX: boolean;
}

export type HdLandmarkId =
  | "komorebi"
  | "grocery"
  | "residence17"
  | "cafe"
  | "repair"
  | "hem18"
  | "hcmute"
  | "busstop";

export const HD_LANDMARK_PRESETS: Readonly<
  Record<HdLandmarkId, { label: string; centerX: number; centerY: number; zoom: number }>
> = Object.freeze({
  komorebi: { label: "Komorebi", centerX: 200, centerY: 440, zoom: 1.5 },
  grocery: { label: "Tạp Hóa", centerX: 434, centerY: 450, zoom: 1.5 },
  residence17: { label: "No. 17", centerX: 698, centerY: 360, zoom: 1.5 },
  cafe: { label: "Cà Phê", centerX: 1020, centerY: 450, zoom: 1.35 },
  repair: { label: "Sửa Xe", centerX: 1412, centerY: 460, zoom: 1.5 },
  hem18: { label: "Hẻm 18", centerX: 1660, centerY: 450, zoom: 1.5 },
  hcmute: { label: "HCMUTE", centerX: 2008, centerY: 430, zoom: 1.35 },
  busstop: { label: "Bus Stop", centerX: 2448, centerY: 500, zoom: 1.5 },
});

export const HD_ROAD_LANES: Readonly<Record<"west" | "east", HdRoadLane>> = {
  west: { y: 762, spawnX: 2780, despawnX: -110, dir: -1, flipX: true },
  east: { y: 796, spawnX: -110, despawnX: 2780, dir: 1, flipX: false },
};

export const HD_VEHICLE_SPRITE_IDS: readonly HdSpriteId[] = [
  "hd_rider_scooter",
  "hd_rider_delivery",
] as const;

export const HD_BUS_SPRITE_IDS: readonly HdSpriteId[] = [
  "hd_city_bus_closed",
  "hd_city_bus_open",
] as const;

export const HD_WALKER_LANE_Y = { west: 642, east: 648 } as const;

export const HD_CAFE_CENTER_X = 1020;
export const HD_COUNTER_POS = { x: 985, y: 538 };
export const HD_BANHMI_POS = { x: 1264, y: 584 };
export const HD_POLE_POS = { x: 1564, y: 586 };
export const HD_NOTICEBOARD_POS = { x: 1716, y: 586 };

export const HD_TABLE_SLOTS: readonly HdTableSlot[] = [
  { id: "hd_tbl_1", x: 852, y: 614, leftSeatX: 806, rightSeatX: 898, seatY: 616 },
  { id: "hd_tbl_2", x: 1020, y: 616, leftSeatX: 974, rightSeatX: 1066, seatY: 618 },
  { id: "hd_tbl_3", x: 1188, y: 614, leftSeatX: 1142, rightSeatX: 1234, seatY: 616 },
] as const;

/**
 * Validates that every HD traffic sprite and city bus stays strictly below
 * the sidewalk boundary (`HD_SIDEWALK_MAX_Y`) and within world height.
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

export function validateHdBusBayClearance(): { valid: boolean; issues: string[] } {
  return validateHdTrafficClearance(
    { busBay: { y: HD_BUS_BAY_LANE.y } },
    HD_BUS_SPRITE_IDS,
    HD_SIDEWALK_MAX_Y,
    HD_WORLD_HEIGHT,
  );
}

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
  interactiveSpots: InteractiveSpot[];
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
    { id: "hd_wire_1", x0: 0, y0: 292, x1: 698, y1: 318, sag: 22, color: "#2d2834", thickness: 2 },
    { id: "hd_wire_2", x0: 698, y0: 320, x1: 1564, y1: 374, sag: 28, color: "#2d2834", thickness: 2 },
    { id: "hd_wire_3", x0: 698, y0: 332, x1: 1564, y1: 382, sag: 22, color: "#3b3544", thickness: 1 },
    { id: "hd_wire_4", x0: 1564, y0: 376, x1: 2688, y1: 318, sag: 24, color: "#2d2834", thickness: 2 },
    { id: "hd_wire_5", x0: 1564, y0: 386, x1: 2688, y1: 334, sag: 18, color: "#3b3544", thickness: 1 },
    // Delicate architectural service drops to facades
    { id: "hd_wire_drop_komorebi", x0: 186, y0: 312, x1: 240, y1: 372, sag: 12, color: "#342e3d", thickness: 1 },
    { id: "hd_wire_drop_res17", x0: 698, y0: 322, x1: 718, y1: 388, sag: 9, color: "#342e3d", thickness: 1 },
    { id: "hd_wire_drop_cafe", x0: 1080, y0: 370, x1: 1126, y1: 422, sag: 10, color: "#342e3d", thickness: 1 },
  ];
}

/**
 * Pure deterministic builder for the Phase 2.1B expanded HD Vietnamese neighborhood (`2688x810`).
 * All 9 unique landmarks have distinct silhouettes, materials, props, and lighting.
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
    sceneVersion: "hd-neighborhood-v2",
    availability: activity.availability,
    recentContributionCount: activity.recentContributionCount,
    currentStreakDays: activity.currentStreakDays,
  });
  const rng = createRng(seeds.dailyEnvSeed);
  const cafeOpen = tier !== "quiet";

  const entities: HdSceneEntity[] = [
    // Distant skyline mirrored seamlessly across 2688px world
    {
      id: "hd_bg_skyline_left",
      spriteId: "hd_skyline_strip",
      category: "background",
      renderPass: "background",
      x: 0,
      y: 514,
      sortY: 10,
      layerOrder: 0,
    },
    {
      id: "hd_bg_skyline_right",
      spriteId: "hd_skyline_strip",
      category: "background",
      renderPass: "background",
      x: 1440,
      y: 514,
      sortY: 11,
      layerOrder: 0,
      flipX: true,
    },

    // 9 Unique HD Neighborhood Landmarks (zero repeated placeholder townhouses)
    {
      id: "hd_arch_komorebi",
      spriteId: "hd_bldg_komorebi",
      category: "architecture",
      renderPass: "architecture",
      x: 166,
      y: HD_BUILDING_LINE_Y,
      sortY: 50,
      layerOrder: 1,
    },
    {
      id: "hd_arch_grocery",
      spriteId: "hd_bldg_grocery",
      category: "architecture",
      renderPass: "architecture",
      x: 434,
      y: HD_BUILDING_LINE_Y,
      sortY: 51,
      layerOrder: 0,
    },
    {
      id: "hd_arch_residence17",
      spriteId: "hd_bldg_residence17",
      category: "architecture",
      renderPass: "architecture",
      x: 698,
      y: HD_BUILDING_LINE_Y,
      sortY: 52,
      layerOrder: 1,
    },
    {
      id: "hd_arch_cafe_flagship",
      spriteId: cafeOpen ? "hd_cafe_facade_open" : "hd_cafe_facade_quiet",
      category: "architecture",
      renderPass: "architecture",
      x: HD_CAFE_CENTER_X,
      y: HD_BUILDING_LINE_Y,
      sortY: 53,
      layerOrder: 1,
    },
    // Repair shop
    {
      id: "hd_arch_repair",
      spriteId: "hd_bldg_repair",
      category: "architecture",
      renderPass: "architecture",
      x: 1432,
      y: HD_BUILDING_LINE_Y,
      sortY: 51,
      layerOrder: 0,
    },
    {
      id: "hd_arch_hem18",
      spriteId: "hd_bldg_hem18",
      category: "architecture",
      renderPass: "architecture",
      x: 1660,
      y: HD_BUILDING_LINE_Y,
      sortY: 49,
      layerOrder: 0,
    },
    {
      id: "hd_arch_hcmute",
      spriteId: "hd_bldg_hcmute",
      category: "architecture",
      renderPass: "architecture",
      x: 2008,
      y: HD_BUILDING_LINE_Y,
      sortY: 50,
      layerOrder: 1,
    },

    // Bus Stop shelter + interactive Noticeboard + Utility Pole
    {
      id: "hd_prop_bus_shelter",
      spriteId: "hd_bldg_bus_shelter",
      category: "prop",
      renderPass: "ySorted",
      x: HD_BUS_STOP_ANCHOR.shelterX,
      y: HD_BUS_STOP_ANCHOR.shelterY,
      sortY: HD_BUS_STOP_ANCHOR.shelterY - 40, // behind seated bus-stop girl (sortY=564)
      layerOrder: 0,
    },
    {
      id: "hd_prop_noticeboard",
      spriteId: "hd_prop_noticeboard",
      category: "prop",
      renderPass: "ySorted",
      x: HD_NOTICEBOARD_POS.x,
      y: HD_NOTICEBOARD_POS.y,
      sortY: HD_NOTICEBOARD_POS.y,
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

    // Persistent storytelling plants & parked campus vehicles
    {
      id: "hd_prop_plant_komorebi",
      spriteId: "hd_potted_plant",
      category: "prop",
      renderPass: "ySorted",
      x: 34,
      y: 582,
      sortY: 582,
      layerOrder: 0,
    },
    {
      id: "hd_prop_plant_cafe_l",
      spriteId: "hd_potted_plant",
      category: "prop",
      renderPass: "ySorted",
      x: 842,
      y: 580,
      sortY: 580,
      layerOrder: 0,
    },
    {
      id: "hd_prop_plant_seam_left",
      spriteId: "hd_potted_plant",
      category: "prop",
      renderPass: "ySorted",
      x: 310,
      y: 586,
      sortY: 586,
      layerOrder: 0,
    },
    {
      id: "hd_prop_plant_seam_right",
      spriteId: "hd_potted_plant",
      category: "prop",
      renderPass: "ySorted",
      x: 1586,
      y: 588,
      sortY: 588,
      layerOrder: 0,
    },
    {
      id: "hd_prop_plant_bus",
      spriteId: "hd_potted_plant",
      category: "prop",
      renderPass: "ySorted",
      x: 2610,
      y: 586,
      sortY: 586,
      layerOrder: 0,
    },
    {
      id: "hd_veh_parked_campus_bike",
      spriteId: "hd_parked_bicycle",
      category: "vehicle",
      renderPass: "ySorted",
      x: 1812,
      y: 600,
      sortY: 600,
      layerOrder: 1,
      flipX: true,
    },
    {
      id: "hd_veh_parked_campus_scooter",
      spriteId: "hd_parked_scooter_mint",
      category: "vehicle",
      renderPass: "ySorted",
      x: 2216,
      y: 600,
      sortY: 600,
      layerOrder: 1,
    },

    // Perched Saigon sparrows along overhead cables (feet seated on exact wire sag curve)
    {
      id: "hd_wire_bird_1",
      spriteId: "hd_wire_bird",
      category: "animal",
      renderPass: "overhead",
      x: 420,
      y: 329,
      sortY: 910,
      layerOrder: 6,
      animOffsetMs: 0,
    },
    {
      id: "hd_wire_bird_2",
      spriteId: "hd_wire_bird",
      category: "animal",
      renderPass: "overhead",
      x: 1120,
      y: 374,
      sortY: 910,
      layerOrder: 6,
      flipX: true,
      animOffsetMs: 360,
    },
    {
      id: "hd_wire_bird_3",
      spriteId: "hd_wire_bird",
      category: "animal",
      renderPass: "overhead",
      x: 2020,
      y: 376,
      sortY: 910,
      layerOrder: 6,
      animOffsetMs: 680,
    },

    // Foreground tropical foliage framing bottom corners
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
      x: HD_WORLD_WIDTH - 96,
      y: HD_WORLD_HEIGHT + 10,
      sortY: 991,
      layerOrder: 10,
    },
  ];

  // Komorebi bench reader (cozy peaceful ambient detail independent of activity)
  entities.push({
    id: "hd_life_komorebi_reader",
    spriteId: "hd_lifestyle_komorebi_reader",
    category: "character",
    renderPass: "ySorted",
    x: 234,
    y: 556,
    sortY: 572,
    layerOrder: 2,
  });

  // Repair shop mechanic crouching near scooter bay
  if (tier !== "quiet") {
    entities.push({
      id: "hd_life_mechanic",
      spriteId: "hd_lifestyle_mechanic",
      category: "character",
      renderPass: "ySorted",
      x: 1418,
      y: 594,
      sortY: 594,
      layerOrder: 1,
    });
  }

  // Everyday Vietnamese street-life vignettes (outside campus & walking promenade)
  if (tier !== "quiet") {
    entities.push({
      id: "hd_life_tea_newspaper",
      spriteId: "hd_lifestyle_tea_newspaper",
      category: "character",
      renderPass: "ySorted",
      x: 616,
      y: 598,
      sortY: 598,
      layerOrder: 0,
    });
  }
  if (tier === "medium" || tier === "high") {
    entities.push(
      {
        id: "hd_life_chess_pair",
        spriteId: "hd_lifestyle_chess_pair",
        category: "character",
        renderPass: "ySorted",
        x: 526,
        y: 614,
        sortY: 614,
        layerOrder: 1,
      },
      // Restrained adult bamboo water pipe vignette kept separate from student/campus area
      {
        id: "hd_life_dieu_cay",
        spriteId: "hd_lifestyle_dieu_cay",
        category: "character",
        renderPass: "ySorted",
        x: 1326,
        y: 598,
        sortY: 598,
        layerOrder: 0,
      },
      {
        id: "hd_fx_pipe_wisp",
        spriteId: "hd_pipe_wisp",
        category: "fx",
        renderPass: "ySorted",
        x: 1338,
        y: 534,
        sortY: 599,
        layerOrder: 2,
      },
    );
  }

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
        x: 912,
        y: 594,
        sortY: 594,
        layerOrder: 0,
      },
      {
        id: "hd_prop_stool_stack_2",
        spriteId: "hd_stool_stack",
        category: "prop",
        renderPass: "ySorted",
        x: 956,
        y: 594,
        sortY: 594,
        layerOrder: 0,
      },
    );
  } else {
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
        x: 996,
        y: 478,
        sortY: 542,
        layerOrder: 2,
      },
      {
        id: "hd_prop_chalkboard",
        spriteId: "hd_chalkboard_menu",
        category: "prop",
        renderPass: "ySorted",
        x: 786,
        y: 594,
        sortY: 594,
        layerOrder: 0,
      },
      {
        id: "hd_prop_standing_fan",
        spriteId: "hd_standing_fan",
        category: "prop",
        renderPass: "ySorted",
        x: 1102,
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
        x: rng.next() > 0.5 ? 360 : 384,
        y: 598,
        sortY: 598,
        layerOrder: 1,
      },
    );

    const tableCount = tier === "unavailable" ? 1 : tier === "low" ? 1 : tier === "medium" ? 2 : 3;
    const seatedGoal = tier === "unavailable" ? 0 : tier === "low" ? 1 : tier === "medium" ? 3 : 6;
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

      // Emit standalone stool prop ONLY for unoccupied seats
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
        x: 760,
        y: 590,
        sortY: 590,
        layerOrder: 0,
      });
    }
  }

  // Local lighting anchors spanning all 9 landmarks
  const lights: HdLightSource[] = [
    // Komorebi Japanese bookshop
    { id: "hd_light_komorebi", x: 166, y: 470, radius: 165, color: "#ffc972", intensity: 0.86, kind: "interior", flickerPhase: 0.2, scaleY: 0.72 },
    { id: "hd_light_komorebi_upper", x: 186, y: 318, radius: 95, color: "#ffcf82", intensity: 0.62, kind: "window", flickerPhase: 0.8 },
    // Tiệm Tạp Hóa
    { id: "hd_light_grocery", x: 438, y: 474, radius: 150, color: "#eef6d8", intensity: 0.74, kind: "interior", flickerPhase: 1.0, scaleY: 0.72 },
    { id: "hd_light_grocery_upper", x: 446, y: 298, radius: 82, color: "#ffbe70", intensity: 0.52, kind: "window", flickerPhase: 1.6 },
    // Residence No. 17 upstairs desk lamp & monitor glow
    { id: "hd_light_res17_desk", x: 706, y: 218, radius: 108, color: "#ffd586", intensity: 0.8, kind: "window", flickerPhase: 0.5 },
    { id: "hd_light_res17_mid", x: 716, y: 342, radius: 92, color: "#9ee6ec", intensity: 0.52, kind: "window", flickerPhase: 2.1 },
    // Cà Phê Hẻm flagship
    { id: "hd_light_cafe_interior", x: 996, y: 486, radius: cafeOpen ? 210 : 72, color: "#ffca6e", intensity: cafeOpen ? 0.92 : 0.24, kind: "interior", flickerPhase: 0.4, scaleY: 0.72 },
    { id: "hd_light_cafe_pendant_l", x: 926, y: 432, radius: cafeOpen ? 105 : 42, color: "#ffd98a", intensity: cafeOpen ? 0.85 : 0.2, kind: "pendant", flickerPhase: 1.1 },
    { id: "hd_light_cafe_pendant_r", x: 1058, y: 432, radius: cafeOpen ? 105 : 42, color: "#ffd98a", intensity: cafeOpen ? 0.85 : 0.2, kind: "pendant", flickerPhase: 2.3 },
    { id: "hd_light_cafe_upper_win", x: 956, y: 268, radius: 92, color: "#ffcf78", intensity: cafeOpen ? 0.72 : 0.32, kind: "window", flickerPhase: 1.7 },
    // Bánh Mì cart
    { id: "hd_light_banhmi_cart", x: HD_BANHMI_POS.x, y: 520, radius: cafeOpen ? 86 : 28, color: "#ffd684", intensity: cafeOpen ? 0.74 : 0.14, kind: "cart", flickerPhase: 1.5 },
    // Sửa Xe workshop
    { id: "hd_light_repair", x: 1416, y: 484, radius: 148, color: "#cceef2", intensity: cafeOpen ? 0.68 : 0.22, kind: "interior", flickerPhase: 0.7, scaleY: 0.68 },
    // Hẻm 18 receding alley bulb & streetlamp
    { id: "hd_light_hem18", x: 1658, y: 392, radius: 112, color: "#ffda8c", intensity: 0.76, kind: "pendant", flickerPhase: 1.9 },
    { id: "hd_light_streetlamp", x: HD_POLE_POS.x + 28, y: 348, radius: 175, color: "#ffda8c", intensity: 0.96, kind: "streetlamp", flickerPhase: 2.2 },
    // HCMUTE campus gate lanterns
    { id: "hd_light_hcmute_l", x: 1852, y: 344, radius: 98, color: "#ffdc94", intensity: 0.82, kind: "pendant", flickerPhase: 0.3 },
    { id: "hd_light_hcmute_r", x: 2158, y: 344, radius: 98, color: "#ffdc94", intensity: 0.82, kind: "pendant", flickerPhase: 1.4 },
    // Bus shelter overhead light
    { id: "hd_light_bus_shelter", x: 2430, y: 494, radius: 146, color: "#ffe1a2", intensity: 0.88, kind: "interior", flickerPhase: 2.6, scaleY: 0.74 },
    // Wet-asphalt reflection streaks
    { id: "hd_refl_komorebi", x: 166, y: 740, radius: 180, color: "#ffbf6e", intensity: 0.48, kind: "road_reflection", flickerPhase: 0.6, scaleY: 0.18 },
    { id: "hd_refl_cafe", x: 996, y: 734, radius: cafeOpen ? 230 : 80, color: "#ffbe68", intensity: cafeOpen ? 0.58 : 0.12, kind: "road_reflection", flickerPhase: 0.2, scaleY: 0.18 },
    { id: "hd_refl_lamp", x: HD_POLE_POS.x + 20, y: 742, radius: 150, color: "#ffd884", intensity: 0.62, kind: "road_reflection", flickerPhase: 2.0, scaleY: 0.2 },
    { id: "hd_refl_bus", x: 2448, y: 742, radius: 175, color: "#ffd884", intensity: 0.58, kind: "road_reflection", flickerPhase: 1.2, scaleY: 0.2 },
  ];

  const interactiveSpots: InteractiveSpot[] = [
    {
      id: "noticeboard",
      label: "Community Noticeboard",
      x: HD_NOTICEBOARD_POS.x - 38,
      y: HD_NOTICEBOARD_POS.y - 88,
      width: 76,
      height: 90,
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
    interactiveSpots,
  };
}
