import type { SpriteId } from "@/assets/registry";
import {
  classifyActivity,
  DEFAULT_ACTIVITY_THRESHOLDS,
} from "@/domain/activity/classify";
import type { ActivityProfile, ActivityThresholds } from "@/domain/activity/schema";
import { sortSceneEntities } from "./depth-sort";
import {
  PEDESTRIAN_SLOTS,
  SCENE_CAPS,
  SEATING_CLUSTERS,
  STANDING_SLOTS,
  VEHICLE_SLOTS,
} from "./layout";
import { createRng, hashSeed } from "./prng";
import type {
  AlleySceneModel,
  LightSource,
  LightingMode,
  OverheadWire,
  SceneEntity,
} from "./scene-types";
import { buildGroundTilemap, SCENE_HEIGHT, SCENE_WIDTH, TILE_SIZE } from "./tilemap";

export interface BuildAlleySceneOptions {
  lightingMode?: LightingMode;
  thresholds?: ActivityThresholds;
}

const VEHICLE_POOL: readonly SpriteId[] = [
  "motorbike_maroon",
  "motorbike_green",
  "motorbike_navy",
  "scooter_cream",
  "scooter_mint",
  "bicycle_blue",
  "bicycle_red",
];

const SEATED_POOL: readonly SpriteId[] = [
  "char_seated_a",
  "char_seated_b",
  "char_seated_c",
];

const PEDESTRIAN_POOL: readonly SpriteId[] = [
  "char_pedestrian_a",
  "char_pedestrian_b",
];

/** Center world anchor of Cà Phê Hẻm for camera framing */
export const CAFE_FOCUS_POINT = { x: 448, y: 340 } as const;

function buildOverheadWires(): OverheadWire[] {
  return [
    // Upper Saigon utility wires draped along high rooflines — every shop sign stays 100% legible!
    { id: "wire_1", x0: 0, y0: 158, x1: 754, y1: 214, sag: 14, color: "#1d222b", thickness: 1 },
    { id: "wire_2", x0: 0, y0: 164, x1: 758, y1: 215, sag: 10, color: "#2d3440", thickness: 1 },
    { id: "wire_3", x0: 122, y0: 184, x1: 760, y1: 216, sag: 9, color: "#262c36", thickness: 1 },
    { id: "wire_4", x0: 274, y0: 170, x1: 762, y1: 216, sag: 11, color: "#1d222b", thickness: 1 },
    { id: "wire_5", x0: 534, y0: 194, x1: 766, y1: 228, sag: 8, color: "#2d3440", thickness: 1 },
    { id: "wire_6", x0: 766, y0: 216, x1: 932, y1: 218, sag: 10, color: "#1d222b", thickness: 2 },
    { id: "wire_7", x0: 768, y0: 224, x1: 936, y1: 224, sag: 8, color: "#2a303b", thickness: 1 },
    { id: "wire_8", x0: 932, y0: 218, x1: 960, y1: 214, sag: 4, color: "#1d222b", thickness: 1 },
  ];
}

function buildStaticArchitecture(cafeOpen: boolean): SceneEntity[] {
  const groundY = 348;
  const entities: SceneEntity[] = [
    // --- 7 Visually Distinct Neighborhood Buildings + Receding Hẻm 18 ---
    {
      id: "arch_res_left",
      spriteId: "bldg_residence_left",
      category: "architecture",
      renderPass: "architecture",
      x: 0,
      y: groundY,
      sortY: 10,
      layerOrder: 0,
    },
    {
      id: "arch_tap_hoa",
      spriteId: "bldg_tap_hoa",
      category: "architecture",
      renderPass: "architecture",
      x: 124,
      y: groundY,
      sortY: 10,
      layerOrder: 0,
    },
    {
      id: "arch_infill_banhmi",
      spriteId: "bldg_infill_banhmi",
      category: "architecture",
      renderPass: "architecture",
      x: 272,
      y: groundY,
      sortY: 10,
      layerOrder: 0,
    },
    {
      id: "arch_townhouse_cafe",
      spriteId: "townhouse_cafe",
      category: "architecture",
      renderPass: "architecture",
      x: 344,
      y: groundY,
      sortY: 10,
      layerOrder: 0,
    },
    {
      id: "arch_sua_xe",
      spriteId: "bldg_sua_xe",
      category: "architecture",
      renderPass: "architecture",
      x: 536,
      y: groundY,
      sortY: 10,
      layerOrder: 0,
    },
    {
      id: "arch_side_alley",
      spriteId: "side_alley_receding",
      category: "architecture",
      renderPass: "architecture",
      x: 670,
      y: groundY,
      sortY: 8,
      layerOrder: 0,
    },
    {
      id: "arch_corner_right",
      spriteId: "bldg_corner_right",
      category: "architecture",
      renderPass: "architecture",
      x: 746,
      y: groundY,
      sortY: 10,
      layerOrder: 0,
    },
    {
      id: "arch_edge_right",
      spriteId: "bldg_edge_right",
      category: "architecture",
      renderPass: "architecture",
      x: 870,
      y: groundY,
      sortY: 10,
      layerOrder: 0,
    },

    // --- Rooftop Water Tanks & Yagi TV Antennas ---
    {
      id: "arch_water_tank_left",
      spriteId: "rooftop_water_tank",
      category: "architecture",
      renderPass: "architecture",
      x: 58,
      y: 152,
      sortY: 12,
      layerOrder: 1,
    },
    {
      id: "arch_water_tank_cafe",
      spriteId: "rooftop_water_tank",
      category: "architecture",
      renderPass: "architecture",
      x: 392,
      y: 226,
      sortY: 12,
      layerOrder: 1,
    },
    {
      id: "arch_antenna_left",
      spriteId: "rooftop_antenna",
      category: "architecture",
      renderPass: "architecture",
      x: 104,
      y: 150,
      sortY: 12,
      layerOrder: 1,
    },
    {
      id: "arch_antenna_cafe",
      spriteId: "rooftop_antenna",
      category: "architecture",
      renderPass: "architecture",
      x: 492,
      y: 224,
      sortY: 12,
      layerOrder: 1,
    },
    {
      id: "arch_antenna_right",
      spriteId: "rooftop_antenna",
      category: "architecture",
      renderPass: "architecture",
      x: 832,
      y: 146,
      sortY: 12,
      layerOrder: 1,
    },

    // --- Café Signage, Wall Calendar & Hanging Grocery Baskets ---
    {
      id: "arch_cafe_signboard",
      spriteId: "cafe_signboard",
      category: "architecture",
      renderPass: "architecture",
      x: 440,
      y: 288,
      sortY: 20,
      layerOrder: 3,
    },
    {
      id: "arch_wall_calendar",
      spriteId: "wall_calendar",
      category: "detail",
      renderPass: "architecture",
      x: 356,
      y: 326,
      sortY: 16,
      layerOrder: 2,
    },
    {
      id: "arch_hanging_baskets",
      spriteId: "hanging_baskets",
      category: "detail",
      renderPass: "architecture",
      x: 232,
      y: 280,
      sortY: 18,
      layerOrder: 2,
    },
    {
      id: "arch_wall_fan",
      spriteId: "wall_fan_mounted",
      category: "prop",
      renderPass: "architecture",
      x: 520,
      y: 316,
      sortY: 18,
      layerOrder: 2,
      staticFrame: cafeOpen ? undefined : 0,
    },

    // --- Night-Mode Emissive Lit Residential Windows Across Neighborhood ---
    {
      id: "emissive_res_l1",
      spriteId: "window_lit_warm_sm",
      category: "emissive",
      renderPass: "architecture",
      x: 19,
      y: 181,
      sortY: 14,
      layerOrder: 4,
      nightOnly: true,
    },
    {
      id: "emissive_res_l2",
      spriteId: "window_lit_warm_sm",
      category: "emissive",
      renderPass: "architecture",
      x: 73,
      y: 237,
      sortY: 14,
      layerOrder: 4,
      nightOnly: true,
    },
    {
      id: "emissive_taphoa_win",
      spriteId: "window_lit_cool",
      category: "emissive",
      renderPass: "architecture",
      x: 146,
      y: 206,
      sortY: 14,
      layerOrder: 4,
      nightOnly: true,
    },
    {
      id: "emissive_infill_win",
      spriteId: "window_lit_warm_sm",
      category: "emissive",
      renderPass: "architecture",
      x: 294,
      y: 194,
      sortY: 14,
      layerOrder: 4,
      nightOnly: true,
    },
    {
      id: "emissive_cafe_center",
      spriteId: "window_lit_warm_lg",
      category: "emissive",
      renderPass: "architecture",
      x: 424,
      y: 243,
      sortY: 14,
      layerOrder: 4,
      nightOnly: true,
    },
    {
      id: "emissive_suaxe_win",
      spriteId: "window_lit_cool",
      category: "emissive",
      renderPass: "architecture",
      x: 569,
      y: 214,
      sortY: 14,
      layerOrder: 4,
      nightOnly: true,
    },
    {
      id: "emissive_corner_r1",
      spriteId: "window_lit_warm_sm",
      category: "emissive",
      renderPass: "architecture",
      x: 781,
      y: 177,
      sortY: 14,
      layerOrder: 4,
      nightOnly: true,
    },
    {
      id: "emissive_corner_r2",
      spriteId: "window_lit_warm_sm",
      category: "emissive",
      renderPass: "architecture",
      x: 825,
      y: 233,
      sortY: 14,
      layerOrder: 4,
      nightOnly: true,
    },
    {
      id: "emissive_edge_r",
      spriteId: "window_lit_cool",
      category: "emissive",
      renderPass: "architecture",
      x: 898,
      y: 208,
      sortY: 14,
      layerOrder: 4,
      nightOnly: true,
    },
  ];

  // Closed accordion shutter over café when resting
  if (!cafeOpen) {
    entities.push({
      id: "arch_cafe_shutter_closed",
      spriteId: "cafe_shutter_closed",
      category: "architecture",
      renderPass: "architecture",
      x: 368,
      y: groundY,
      sortY: 18,
      layerOrder: 2,
    });
  }

  // Foldable red/cream café awning
  entities.push({
    id: "arch_cafe_awning",
    spriteId: cafeOpen ? "cafe_awning_open" : "cafe_awning_closed",
    category: "architecture",
    renderPass: cafeOpen ? "overhead" : "architecture",
    x: 368,
    y: 286,
    sortY: 22,
    layerOrder: 0,
  });

  // Two Saigon concrete utility poles flanking the right street & edge
  entities.push(
    {
      id: "prop_utility_pole_1",
      spriteId: "utility_pole",
      category: "architecture",
      renderPass: "ySorted",
      x: 758,
      y: 368,
      sortY: 368,
      layerOrder: 1,
    },
    {
      id: "prop_utility_pole_2",
      spriteId: "utility_pole",
      category: "architecture",
      renderPass: "ySorted",
      x: 930,
      y: 368,
      sortY: 368,
      layerOrder: 1,
    },
  );

  return entities;
}

function buildPermanentDetails(cafeOpen: boolean): SceneEntity[] {
  return [
    // Beverage crates outside Tiệm Tạp Hóa
    {
      id: "detail_crates_taphoa",
      spriteId: "beverage_crates",
      category: "prop",
      renderPass: "ySorted",
      x: 138,
      y: 366,
      sortY: 366,
      layerOrder: 0,
    },
    // Mechanic toolbox & spare tire outside Tiệm Sửa Xe
    {
      id: "detail_repair_tools",
      spriteId: "repair_tools_prop",
      category: "prop",
      renderPass: "ySorted",
      x: 632,
      y: 366,
      sortY: 366,
      layerOrder: 0,
    },
    // Potted plants placed deliberately along building bases
    {
      id: "detail_boug_res_left",
      spriteId: "flowerpot_bougainvillea",
      category: "detail",
      renderPass: "ySorted",
      x: 24,
      y: 364,
      sortY: 364,
      layerOrder: 0,
    },
    {
      id: "detail_fern_cafe_left",
      spriteId: "flowerpot_fern",
      category: "detail",
      renderPass: "ySorted",
      x: 348,
      y: 362,
      sortY: 362,
      layerOrder: 0,
    },
    {
      id: "detail_terracotta_corner",
      spriteId: "flowerpot_terracotta",
      category: "detail",
      renderPass: "ySorted",
      x: 862,
      y: 362,
      sortY: 362,
      layerOrder: 0,
    },
    // Green alley trash bin near edge townhouse
    {
      id: "detail_trash_bin",
      spriteId: "trash_bin",
      category: "detail",
      renderPass: "ySorted",
      x: 902,
      y: 364,
      sortY: 364,
      layerOrder: 0,
    },
    // Golden sleeping neighborhood dog (`chó vàng`) near residence entrance
    {
      id: "detail_sleeping_dog",
      spriteId: "sleeping_dog",
      category: "detail",
      renderPass: "ySorted",
      x: 74,
      y: 374,
      sortY: 374,
      layerOrder: 1,
    },
    // Curled sleeping orange tabby cat near corner wall
    {
      id: "detail_sleeping_cat",
      spriteId: "sleeping_cat",
      category: "detail",
      renderPass: "ySorted",
      x: 792,
      y: 372,
      sortY: 372,
      layerOrder: 1,
    },
    // Opposite foreground curb concrete planters for depth framing
    {
      id: "detail_fg_planter_left",
      spriteId: "foreground_planter",
      category: "detail",
      renderPass: "ySorted",
      x: 72,
      y: 534,
      sortY: 534,
      layerOrder: 0,
    },
    {
      id: "detail_fg_planter_right",
      spriteId: "foreground_planter",
      category: "detail",
      renderPass: "ySorted",
      x: 886,
      y: 534,
      sortY: 534,
      layerOrder: 0,
    },
    // Hanging warm café tungsten bulb & silk lantern
    {
      id: "detail_cafe_bulb",
      spriteId: "hanging_bulb",
      category: "detail",
      renderPass: "overhead",
      x: 438,
      y: 309,
      sortY: 40,
      layerOrder: 2,
      staticFrame: cafeOpen ? undefined : 0,
    },
    {
      id: "detail_lantern_left",
      spriteId: "hanging_lantern",
      category: "detail",
      renderPass: "overhead",
      x: 378,
      y: 310,
      sortY: 40,
      layerOrder: 2,
      animOffsetMs: 300,
    },
  ];
}

/**
 * Pure, deterministic activity-to-scene engine for the expanded 960x540 neighborhood.
 * `lightingMode` is NEVER included in the PRNG seed, guaranteeing identical geometry
 * and object placements between Day and Night modes.
 */
export function buildAlleyScene(
  activity: ActivityProfile,
  options: BuildAlleySceneOptions = {},
): AlleySceneModel {
  const lightingMode: LightingMode = options.lightingMode ?? "day";
  const thresholds = options.thresholds ?? DEFAULT_ACTIVITY_THRESHOLDS;
  const classification = classifyActivity(activity, thresholds);
  const { tier, hasLongStreak } = classification;

  const seedKey = [
    activity.username,
    activity.referenceTimestamp,
    activity.availability,
    String(activity.recentContributionCount ?? "none"),
    String(activity.currentStreakDays ?? "none"),
  ].join("|");
  const seed = hashSeed(seedKey);
  const rng = createRng(seed);

  const cafeOpen = tier !== "quiet";
  const tiles = buildGroundTilemap(rng);
  const wires = buildOverheadWires();
  const entities: SceneEntity[] = [
    ...buildStaticArchitecture(cafeOpen),
    ...buildPermanentDetails(cafeOpen),
  ];

  let seatedCustomers = 0;
  let standingCustomers = 0;
  let vehiclesCount = 0;
  let pedestriansCount = 0;
  let vendorCount = 0;

  if (tier === "quiet") {
    // Closed café & quiet street: shutter down, stacked stools, covered bánh mì cart, 1 bicycle
    entities.push(
      {
        id: "prop_banhmi_closed",
        spriteId: "xe_banh_mi_closed",
        category: "prop",
        renderPass: "ySorted",
        x: 306,
        y: 378,
        sortY: 378,
        layerOrder: 0,
      },
      {
        id: "prop_stool_stack_red",
        spriteId: "stool_stack_red",
        category: "prop",
        renderPass: "ySorted",
        x: 396,
        y: 374,
        sortY: 374,
        layerOrder: 0,
      },
      {
        id: "prop_stool_stack_blue",
        spriteId: "stool_stack_blue",
        category: "prop",
        renderPass: "ySorted",
        x: 414,
        y: 374,
        sortY: 374,
        layerOrder: 0,
      },
      {
        id: "prop_supplies_quiet",
        spriteId: "coffee_supplies",
        category: "prop",
        renderPass: "ySorted",
        x: 488,
        y: 372,
        sortY: 372,
        layerOrder: 0,
      },
      {
        id: "veh_quiet_bike",
        spriteId: "bicycle_blue",
        category: "vehicle",
        renderPass: "ySorted",
        x: VEHICLE_SLOTS[0]!.x,
        y: VEHICLE_SLOTS[0]!.y,
        sortY: VEHICLE_SLOTS[0]!.y,
        layerOrder: 1,
      },
    );
    vehiclesCount = 1;
  } else {
    // Open café counter setup
    entities.push(
      {
        id: "prop_banhmi_cart",
        spriteId: "xe_banh_mi",
        category: "prop",
        renderPass: "ySorted",
        x: 306,
        y: 378,
        sortY: 378,
        layerOrder: 0,
        groupId: "banhmi_group",
      },
      {
        id: "prop_cafe_counter",
        spriteId: "cafe_counter",
        category: "prop",
        renderPass: "ySorted",
        x: 440,
        y: 364,
        sortY: 364,
        layerOrder: 0,
        groupId: "cafe_counter_group",
      },
      {
        id: "prop_coffee_phin",
        spriteId: "coffee_phin",
        category: "prop",
        renderPass: "ySorted",
        x: 458,
        y: 350,
        sortY: 364,
        layerOrder: 0,
        subOrder: 2,
        groupId: "cafe_counter_group",
      },
      {
        id: "prop_thermos",
        spriteId: "thermos",
        category: "prop",
        renderPass: "ySorted",
        x: 448,
        y: 348,
        sortY: 364,
        layerOrder: 0,
        subOrder: 2,
        groupId: "cafe_counter_group",
      },
      {
        id: "prop_tea_container",
        spriteId: "tea_container",
        category: "prop",
        renderPass: "ySorted",
        x: 426,
        y: 349,
        sortY: 364,
        layerOrder: 0,
        subOrder: 2,
        groupId: "cafe_counter_group",
      },
      {
        id: "prop_coffee_supplies",
        spriteId: "coffee_supplies",
        category: "prop",
        renderPass: "ySorted",
        x: 516,
        y: 366,
        sortY: 366,
        layerOrder: 0,
      },
      {
        id: "prop_electric_fan",
        spriteId: "electric_fan",
        category: "prop",
        renderPass: "ySorted",
        x: 484,
        y: 366,
        sortY: 366,
        layerOrder: 1,
        staticFrame: tier === "unavailable" ? 0 : undefined,
      },
    );

    if (tier === "unavailable") {
      // Neutral standby fallback: neat empty tables, thermos/phin ready, 1 bicycle
      for (const slot of [SEATING_CLUSTERS[1]!, SEATING_CLUSTERS[3]!]) {
        const g = slot.id;
        entities.push(
          {
            id: `${g}_table`,
            spriteId: "table_low",
            category: "prop",
            renderPass: "ySorted",
            x: slot.x,
            y: slot.y,
            sortY: slot.y,
            layerOrder: 0,
            groupId: g,
          },
          {
            id: `${g}_stool_l`,
            spriteId: "stool_red",
            category: "prop",
            renderPass: "ySorted",
            x: slot.x - 16,
            y: slot.y + 1,
            sortY: slot.y + 1,
            layerOrder: 0,
            groupId: g,
          },
          {
            id: `${g}_stool_r`,
            spriteId: "stool_blue",
            category: "prop",
            renderPass: "ySorted",
            x: slot.x + 16,
            y: slot.y + 1,
            sortY: slot.y + 1,
            layerOrder: 0,
            groupId: g,
          },
        );
      }
      entities.push({
        id: "veh_standby_bike",
        spriteId: "bicycle_red",
        category: "vehicle",
        renderPass: "ySorted",
        x: VEHICLE_SLOTS[3]!.x,
        y: VEHICLE_SLOTS[3]!.y,
        sortY: VEHICLE_SLOTS[3]!.y,
        layerOrder: 1,
        flipX: true,
      });
      vehiclesCount = 1;
    } else {
      // Active neighborhood: Café owner + Bánh mì vendor + Mechanic (at medium/high)
      entities.push(
        {
          id: "char_owner_main",
          spriteId: "char_owner",
          category: "character",
          renderPass: "ySorted",
          x: 440,
          y: 356,
          sortY: 356,
          layerOrder: 1,
          groupId: "cafe_counter_group",
          animOffsetMs: 120,
        },
        {
          id: "fx_coffee_steam",
          spriteId: "coffee_steam",
          category: "fx",
          renderPass: "ySorted",
          x: 458,
          y: 340,
          sortY: 364,
          layerOrder: 1,
          subOrder: 5,
        },
      );
      vendorCount += 1;

      if (tier === "medium" || tier === "high") {
        entities.push({
          id: "char_banhmi_vendor",
          spriteId: "char_banhmi_vendor",
          category: "character",
          renderPass: "ySorted",
          x: 306,
          y: 364,
          sortY: 364,
          layerOrder: 1,
          groupId: "banhmi_group",
          animOffsetMs: 400,
        });
        vendorCount += 1;
      }

      if (tier === "high" || tier === "medium") {
        entities.push({
          id: "char_mechanic",
          spriteId: "char_mechanic",
          category: "character",
          renderPass: "ySorted",
          x: 590,
          y: 366,
          sortY: 366,
          layerOrder: 1,
          animOffsetMs: 260,
        });
        vendorCount += 1;
      }

      const targetClusters =
        tier === "low" ? 2 : tier === "medium" ? 3 : SCENE_CAPS.MAX_SEATING_CLUSTERS;
      const targetSeated = Math.min(
        SCENE_CAPS.MAX_SEATED,
        tier === "low" ? rng.int(1, 2) : tier === "medium" ? rng.int(3, 4) : 7,
      );
      const targetStanding = Math.min(
        SCENE_CAPS.MAX_STANDING,
        tier === "low" ? 0 : tier === "medium" ? 2 : 3,
      );
      const targetVehicles = Math.min(
        SCENE_CAPS.MAX_VEHICLES,
        tier === "low" ? 2 : tier === "medium" ? 4 : 6,
      );
      const targetPedestrians = Math.min(
        SCENE_CAPS.MAX_PEDESTRIANS,
        tier === "low" ? 1 : tier === "medium" ? 2 : 4,
      );

      const orderedClusters =
        tier === "low"
          ? [SEATING_CLUSTERS[1]!, SEATING_CLUSTERS[3]!]
          : tier === "medium"
            ? [SEATING_CLUSTERS[1]!, SEATING_CLUSTERS[2]!, SEATING_CLUSTERS[3]!]
            : [...SEATING_CLUSTERS];

      const selectedClusters = orderedClusters.slice(0, targetClusters);
      const seatedOrder = rng.shuffle(SEATED_POOL);

      let placedSeated = 0;
      for (let ci = 0; ci < selectedClusters.length; ci++) {
        const slot = selectedClusters[ci]!;
        const g = slot.id;
        entities.push({
          id: `${g}_table`,
          spriteId: "table_low",
          category: "prop",
          renderPass: "ySorted",
          x: slot.x,
          y: slot.y,
          sortY: slot.y,
          layerOrder: 0,
          groupId: g,
        });

        const tableProp: SpriteId =
          ci === 0 ? "metal_tray" : ci % 2 === 1 ? "iced_coffee" : "newspaper";
        entities.push({
          id: `${g}_top_prop`,
          spriteId: tableProp,
          category: "prop",
          renderPass: "ySorted",
          x: slot.x + (tableProp === "iced_coffee" ? -3 : 0),
          y: slot.y - 7,
          sortY: slot.y,
          layerOrder: 0,
          subOrder: 2,
          groupId: g,
        });

        if (placedSeated < targetSeated) {
          entities.push({
            id: `${g}_cust_l`,
            spriteId: seatedOrder[placedSeated % seatedOrder.length]!,
            category: "character",
            renderPass: "ySorted",
            x: slot.x - 16,
            y: slot.y + 3,
            sortY: slot.y + 3,
            layerOrder: 1,
            flipX: false,
            groupId: g,
            animOffsetMs: (ci * 370 + 110) % 1400,
          });
          placedSeated++;
        } else {
          entities.push({
            id: `${g}_stool_l`,
            spriteId: ci % 2 === 0 ? "stool_red" : "stool_blue",
            category: "prop",
            renderPass: "ySorted",
            x: slot.x - 16,
            y: slot.y + 1,
            sortY: slot.y + 1,
            layerOrder: 0,
            groupId: g,
          });
        }

        if (placedSeated < targetSeated && (tier === "high" || ci < 2)) {
          entities.push({
            id: `${g}_cust_r`,
            spriteId: seatedOrder[placedSeated % seatedOrder.length]!,
            category: "character",
            renderPass: "ySorted",
            x: slot.x + 16,
            y: slot.y + 3,
            sortY: slot.y + 3,
            layerOrder: 1,
            flipX: true,
            groupId: g,
            animOffsetMs: (ci * 510 + 420) % 1400,
          });
          placedSeated++;
        } else {
          entities.push({
            id: `${g}_stool_r`,
            spriteId: ci % 2 === 0 ? "stool_blue" : "stool_red",
            category: "prop",
            renderPass: "ySorted",
            x: slot.x + 16,
            y: slot.y + 1,
            sortY: slot.y + 1,
            layerOrder: 0,
            groupId: g,
          });
        }
      }
      seatedCustomers = placedSeated;

      // Standing customers distributed across café, bánh mì, grocery
      const standSubset = STANDING_SLOTS.slice(0, targetStanding);
      for (let i = 0; i < standSubset.length; i++) {
        const slot = standSubset[i]!;
        entities.push({
          id: slot.id,
          spriteId: "char_standing_a",
          category: "character",
          renderPass: "ySorted",
          x: slot.x,
          y: slot.y,
          sortY: slot.y,
          layerOrder: 1,
          flipX: slot.flipX,
          animOffsetMs: i * 480,
        });
      }
      standingCustomers = standSubset.length;

      // Curbside vehicles distributed across full street
      const chosenVehicles = rng.shuffle(VEHICLE_POOL).slice(0, targetVehicles);
      const vehicleSlotSubset =
        targetVehicles === 2
          ? [VEHICLE_SLOTS[2]!, VEHICLE_SLOTS[4]!]
          : targetVehicles === 4
            ? [VEHICLE_SLOTS[0]!, VEHICLE_SLOTS[2]!, VEHICLE_SLOTS[3]!, VEHICLE_SLOTS[5]!]
            : [...VEHICLE_SLOTS].slice(0, targetVehicles);

      for (let i = 0; i < vehicleSlotSubset.length; i++) {
        const slot = vehicleSlotSubset[i]!;
        entities.push({
          id: slot.id,
          spriteId: chosenVehicles[i]!,
          category: "vehicle",
          renderPass: "ySorted",
          x: slot.x,
          y: slot.y,
          sortY: slot.y,
          layerOrder: 1,
          flipX: slot.flipX,
        });
      }
      vehiclesCount = vehicleSlotSubset.length;

      // Foreground pedestrians
      const pedChoices = rng.shuffle(PEDESTRIAN_POOL);
      const pedSlots =
        targetPedestrians === 1
          ? [PEDESTRIAN_SLOTS[1]!]
          : targetPedestrians === 2
            ? [PEDESTRIAN_SLOTS[1]!, PEDESTRIAN_SLOTS[2]!]
            : [...PEDESTRIAN_SLOTS].slice(0, targetPedestrians);

      for (let i = 0; i < pedSlots.length; i++) {
        const slot = pedSlots[i]!;
        entities.push({
          id: slot.id,
          spriteId: pedChoices[i % pedChoices.length]!,
          category: "character",
          renderPass: "ySorted",
          x: slot.x,
          y: slot.y,
          sortY: slot.y,
          layerOrder: 1,
          flipX: slot.flipX,
          animOffsetMs: i * 620,
        });
      }
      pedestriansCount = pedSlots.length;
    }

    // Long contribution streak adds cozy celebratory neighborhood lights & blossom decor
    if (hasLongStreak) {
      entities.push(
        {
          id: "streak_garland",
          spriteId: "streak_string_lights",
          category: "fx",
          renderPass: "overhead",
          x: 370,
          y: 306,
          sortY: 45,
          layerOrder: 4,
        },
        {
          id: "streak_alley_garland",
          spriteId: "streak_alley_garland",
          category: "fx",
          renderPass: "overhead",
          x: 672,
          y: 236,
          sortY: 45,
          layerOrder: 4,
        },
        {
          id: "streak_lantern_right",
          spriteId: "hanging_lantern",
          category: "detail",
          renderPass: "overhead",
          x: 502,
          y: 310,
          sortY: 40,
          layerOrder: 2,
          animOffsetMs: 750,
        },
        {
          id: "streak_blossom_pot",
          spriteId: "streak_blossom_pot",
          category: "detail",
          renderPass: "ySorted",
          x: 256,
          y: 368,
          sortY: 368,
          layerOrder: 0,
        },
        {
          id: "streak_chalkboard",
          spriteId: "streak_chalkboard",
          category: "prop",
          renderPass: "ySorted",
          x: 544,
          y: 374,
          sortY: 374,
          layerOrder: 0,
        },
      );
    }
  }

  // Rich night-time light sources across the entire 960x540 neighborhood
  const lights: LightSource[] = [
    // Central Cà Phê Hẻm glow
    { id: "light_cafe_bulb", x: 438, y: 318, radius: cafeOpen ? 102 : 44, color: "#ffd073", intensity: cafeOpen ? 0.92 : 0.34, kind: "bulb", flickerPhase: 0 },
    { id: "light_lantern_left", x: 378, y: 320, radius: 60, color: "#ff9b54", intensity: cafeOpen ? 0.7 : 0.36, kind: "lantern", flickerPhase: 1.4 },
    // Tiệm Tạp Hóa warm shopfront spill
    { id: "light_taphoa_shop", x: 198, y: 326, radius: 92, color: "#ffe6ad", intensity: 0.62, kind: "shopfront", flickerPhase: 0.5 },
    // Xe Bánh Mì tiny warm cart lamp
    { id: "light_banhmi_cart", x: 306, y: 350, radius: cafeOpen ? 56 : 26, color: "#ffd480", intensity: cafeOpen ? 0.62 : 0.22, kind: "cart", flickerPhase: 1.8 },
    // Tiệm Sửa Xe cool fluorescent mechanic bay glow
    { id: "light_suaxe_bay", x: 594, y: 326, radius: 82, color: "#c2f0ef", intensity: 0.52, kind: "shopfront", flickerPhase: 2.2 },
    // Hẻm 18 side-alley sconce glow
    { id: "light_side_alley", x: 686, y: 266, radius: 62, color: "#ffd28a", intensity: 0.58, kind: "alley", flickerPhase: 1.1 },
    // Two streetlamps illuminating the concrete road & pedestrians
    { id: "light_streetlamp_1", x: 745, y: 278, radius: 112, color: "#ffe4a8", intensity: 0.85, kind: "streetlamp", flickerPhase: 2.7 },
    { id: "light_streetlamp_2", x: 917, y: 278, radius: 102, color: "#ffe4a8", intensity: 0.78, kind: "streetlamp", flickerPhase: 3.1 },
    // Residential upstairs window glow pools
    { id: "light_win_l1", x: 32, y: 195, radius: 44, color: "#ffc971", intensity: 0.45, kind: "window", flickerPhase: 0.4 },
    { id: "light_win_l2", x: 86, y: 251, radius: 44, color: "#ffc971", intensity: 0.45, kind: "window", flickerPhase: 1.2 },
    { id: "light_win_taphoa", x: 159, y: 219, radius: 40, color: "#9ae8e5", intensity: 0.4, kind: "window", flickerPhase: 2.4 },
    { id: "light_win_infill", x: 307, y: 208, radius: 38, color: "#ffc971", intensity: 0.42, kind: "window", flickerPhase: 0.9 },
    { id: "light_win_cafe", x: 440, y: 258, radius: 48, color: "#ffd166", intensity: 0.58, kind: "window", flickerPhase: 2.1 },
    { id: "light_win_suaxe", x: 582, y: 227, radius: 40, color: "#9ae8e5", intensity: 0.38, kind: "window", flickerPhase: 3.3 },
    { id: "light_win_corner1", x: 794, y: 191, radius: 44, color: "#ffc971", intensity: 0.46, kind: "window", flickerPhase: 1.6 },
    { id: "light_win_corner2", x: 838, y: 247, radius: 44, color: "#ffc971", intensity: 0.46, kind: "window", flickerPhase: 2.9 },
    { id: "light_win_edge", x: 911, y: 221, radius: 40, color: "#9ae8e5", intensity: 0.38, kind: "window", flickerPhase: 3.8 },
  ];

  if (cafeOpen && hasLongStreak) {
    lights.push(
      { id: "light_lantern_right", x: 502, y: 320, radius: 60, color: "#ff9b54", intensity: 0.72, kind: "lantern", flickerPhase: 0.9 },
      { id: "light_garland_cafe", x: 440, y: 312, radius: 74, color: "#ffe08a", intensity: 0.46, kind: "garland", flickerPhase: 1.9 },
      { id: "light_garland_alley", x: 709, y: 246, radius: 54, color: "#ffe08a", intensity: 0.5, kind: "garland", flickerPhase: 2.5 },
    );
  }

  return {
    width: SCENE_WIDTH,
    height: SCENE_HEIGHT,
    tileSize: TILE_SIZE,
    lightingMode,
    activityTier: tier,
    hasLongStreak,
    cafeOpen,
    seed,
    moodCaption: classification.summaryLabel,
    moodVietnamese: classification.moodVietnamese,
    counts: {
      seatedCustomers,
      standingCustomers,
      vehicles: vehiclesCount,
      pedestrians: pedestriansCount,
      totalCharacters: vendorCount + seatedCustomers + standingCustomers + pedestriansCount,
    },
    tiles,
    wires,
    entities: sortSceneEntities(entities),
    lights,
  };
}
