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
  InteractiveSpot,
  LightSource,
  LightingMode,
  OverheadWire,
  SceneEntity,
  SceneWaypoint,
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
  "char_student_a",
  "char_student_b",
  "char_pedestrian_a",
  "char_pedestrian_b",
];

/** Center world anchor of Cà Phê Hẻm for camera framing */
export const CAFE_FOCUS_POINT = { x: 448, y: 340 } as const;

/** World anchor & hitbox for the interactive neighborhood noticeboard */
export const NOTICEBOARD_ANCHOR = { x: 342, y: 374 } as const;

function buildOverheadWires(): OverheadWire[] {
  return [
    // Upper Saigon utility wires draped cleanly between Komorebi eaves and HCMUTE concrete column edge (zero floating ends!)
    { id: "wire_1", x0: 0, y0: 168, x1: 750, y1: 166, sag: 18, color: "#1d222b", thickness: 1 },
    { id: "wire_2", x0: 0, y0: 174, x1: 750, y1: 172, sag: 14, color: "#2d3440", thickness: 1 },
    { id: "wire_3", x0: 118, y0: 184, x1: 750, y1: 180, sag: 12, color: "#262c36", thickness: 1 },
    { id: "wire_4", x0: 252, y0: 172, x1: 750, y1: 174, sag: 15, color: "#1d222b", thickness: 1 },
  ];
}

function buildWaypoints(): SceneWaypoint[] {
  return [
    { id: "hcmute_gate_entry", kind: "campus_entry", x: 840, y: 356 },
    { id: "hcmute_gate_exit", kind: "campus_exit", x: 840, y: 404 },
    { id: "hcmute_bike_park", kind: "bike_parking", x: 924, y: 382 },
    { id: "komorebi_entry", kind: "shop_entry", x: 84, y: 358 },
    { id: "taphoa_entry", kind: "shop_entry", x: 186, y: 358 },
    { id: "cafe_patio_entry", kind: "shop_entry", x: 440, y: 392 },
    { id: "suaxe_entry", kind: "shop_entry", x: 590, y: 358 },
    { id: "hem18_mouth", kind: "alley_mouth", x: 688, y: 368 },
    { id: "street_west_end", kind: "street_edge", x: 16, y: 498 },
    { id: "street_east_end", kind: "street_edge", x: 944, y: 498 },
  ];
}

function buildStaticArchitecture(cafeOpen: boolean, room17Lit: boolean): SceneEntity[] {
  const groundY = 348;
  const entities: SceneEntity[] = [
    // --- 7 Distinct Neighborhood Locations summing cleanly to 960 px ---
    {
      id: "arch_komorebi",
      spriteId: "bldg_komorebi",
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
      x: 118,
      y: groundY,
      sortY: 10,
      layerOrder: 0,
    },
    {
      id: "arch_residence_17",
      spriteId: "bldg_residence_17",
      category: "architecture",
      renderPass: "architecture",
      x: 252,
      y: groundY,
      sortY: 10,
      layerOrder: 0,
    },
    // Residence No. 17 upstairs study room interior (unlit or softly lit — NO live coding claim!)
    {
      id: "arch_res17_room",
      spriteId: room17Lit ? "res17_room_lit" : "res17_room_unlit",
      category: room17Lit ? "emissive" : "architecture",
      renderPass: "architecture",
      x: 271,
      y: 185,
      sortY: 15,
      layerOrder: 4,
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
      x: 654,
      y: groundY,
      sortY: 8,
      layerOrder: 0,
    },
    {
      id: "arch_hcmute_campus",
      spriteId: "bldg_hcmute_campus",
      category: "architecture",
      renderPass: "architecture",
      x: 722,
      y: groundY,
      sortY: 10,
      layerOrder: 0,
    },

    // --- Rooftop Water Tanks & Yagi TV Antennas ---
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
      id: "arch_antenna_res17",
      spriteId: "rooftop_antenna",
      category: "architecture",
      renderPass: "architecture",
      x: 300,
      y: 158,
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

    // --- Café Signage, Seal Emblem, Wall Calendar, Wall Clock, Baskets, Laundry ---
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
      id: "arch_seal_emblem",
      spriteId: "seal_cafe_emblem",
      category: "detail",
      renderPass: "architecture",
      x: 525,
      y: 304,
      sortY: 19,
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
      id: "arch_wall_clock",
      spriteId: "wall_clock",
      category: "detail",
      renderPass: "architecture",
      x: 492,
      y: 316,
      sortY: 17,
      layerOrder: 2,
    },
    {
      id: "arch_hanging_baskets",
      spriteId: "hanging_baskets",
      category: "detail",
      renderPass: "architecture",
      x: 214,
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
      y: 322,
      sortY: 18,
      layerOrder: 2,
      staticFrame: cafeOpen ? undefined : 0,
    },
    {
      id: "arch_balcony_laundry",
      spriteId: "balcony_laundry",
      category: "detail",
      renderPass: "architecture",
      x: 472,
      y: 266,
      sortY: 21,
      layerOrder: 4,
    },

    // --- Dappled daytime sunlight beneath Komorebi tree (木漏れ日) ---
    {
      id: "fx_komorebi_dapple",
      spriteId: "komorebi_dapple",
      category: "fx",
      renderPass: "architecture",
      x: 6,
      y: 374,
      sortY: 24,
      layerOrder: 5,
      dayOnly: true,
    },

    // --- Night-Mode Emissive Lit Windows & Interiors ---
    {
      id: "emissive_komorebi_glow",
      spriteId: "komorebi_interior_lit",
      category: "emissive",
      renderPass: "architecture",
      x: 12,
      y: 280,
      sortY: 14,
      layerOrder: 4,
      nightOnly: true,
    },
    {
      id: "emissive_komorebi_up",
      spriteId: "window_lit_warm_lg",
      category: "emissive",
      renderPass: "architecture",
      x: 68,
      y: 200,
      sortY: 14,
      layerOrder: 4,
      nightOnly: true,
    },
    {
      id: "emissive_taphoa_win",
      spriteId: "window_lit_cool",
      category: "emissive",
      renderPass: "architecture",
      x: 136,
      y: 206,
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
      x: 562,
      y: 214,
      sortY: 14,
      layerOrder: 4,
      nightOnly: true,
    },
    {
      id: "emissive_hcmute_glass",
      spriteId: "hcmute_lit_windows",
      category: "emissive",
      renderPass: "architecture",
      x: 750,
      y: 134,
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

  // Perched birds resting squarely on wire_1 (y0=168, x0=0, x1=750, y1=166, sag=18)
  entities.push(
    {
      id: "fx_wire_bird_1",
      spriteId: "wire_bird",
      category: "detail",
      renderPass: "overhead",
      x: 190,
      y: Math.round(168 - 2 * (190 / 750) + Math.sin((190 / 750) * Math.PI) * 18),
      sortY: 48,
      layerOrder: 4,
    },
    {
      id: "fx_wire_bird_2",
      spriteId: "wire_bird",
      category: "detail",
      renderPass: "overhead",
      x: 586,
      y: Math.round(168 - 2 * (586 / 750) + Math.sin((586 / 750) * Math.PI) * 18),
      sortY: 48,
      layerOrder: 4,
      flipX: true,
      animOffsetMs: 650,
    },
  );

  // Saigon concrete utility pole beside Hẻm 18 & HCMUTE entrance
  entities.push({
    id: "prop_utility_pole_1",
    spriteId: "utility_pole",
    category: "architecture",
    renderPass: "ySorted",
    x: 730,
    y: 368,
    sortY: 368,
    layerOrder: 1,
  });

  return entities;
}

function buildPermanentDetails(cafeOpen: boolean): SceneEntity[] {
  return [
    // Komorebi sidewalk tree filtering daylight onto bookshop pavement
    {
      id: "detail_komorebi_tree",
      spriteId: "komorebi_tree",
      category: "detail",
      renderPass: "ySorted",
      x: 20,
      y: 374,
      sortY: 374,
      layerOrder: 0,
    },
    // Vintage teal Vietnamese public payphone beside Tiệm Tạp Hóa
    {
      id: "detail_phone_booth",
      spriteId: "public_phone_booth",
      category: "prop",
      renderPass: "ySorted",
      x: 118,
      y: 368,
      sortY: 368,
      layerOrder: 0,
    },
    // Beverage crates outside Tiệm Tạp Hóa
    {
      id: "detail_crates_taphoa",
      spriteId: "beverage_crates",
      category: "prop",
      renderPass: "ySorted",
      x: 152,
      y: 368,
      sortY: 368,
      layerOrder: 0,
    },
    // Interactive neighborhood community noticeboard right beside Residence 17 & Cà Phê Hẻm
    {
      id: "prop_noticeboard_hem",
      spriteId: "noticeboard_hem",
      category: "prop",
      renderPass: "ySorted",
      x: NOTICEBOARD_ANCHOR.x,
      y: NOTICEBOARD_ANCHOR.y,
      sortY: NOTICEBOARD_ANCHOR.y,
      layerOrder: 0,
    },
    // Cute white seal café mascot A-frame advertising sign
    {
      id: "prop_seal_cafe_sign",
      spriteId: "seal_cafe_sign",
      category: "prop",
      renderPass: "ySorted",
      x: 536,
      y: 374,
      sortY: 374,
      layerOrder: 0,
    },
    // Mechanic toolbox & spare tire outside Tiệm Sửa Xe
    {
      id: "detail_repair_tools",
      spriteId: "repair_tools_prop",
      category: "prop",
      renderPass: "ySorted",
      x: 626,
      y: 366,
      sortY: 366,
      layerOrder: 0,
    },
    // HCMUTE campus flagpole & bicycle parking rack
    {
      id: "detail_hcmute_flag",
      spriteId: "hcmute_flag",
      category: "detail",
      renderPass: "ySorted",
      x: 758,
      y: 356,
      sortY: 356,
      layerOrder: 1,
    },
    {
      id: "detail_bike_rack",
      spriteId: "bike_rack",
      category: "prop",
      renderPass: "ySorted",
      x: 924,
      y: 372,
      sortY: 372,
      layerOrder: 0,
    },
    // Potted plants placed deliberately (varied without clutter)
    {
      id: "detail_fern_cafe_left",
      spriteId: "flowerpot_fern",
      category: "detail",
      renderPass: "ySorted",
      x: 374,
      y: 362,
      sortY: 362,
      layerOrder: 0,
    },
    {
      id: "detail_boug_komorebi",
      spriteId: "flowerpot_bougainvillea",
      category: "detail",
      renderPass: "ySorted",
      x: 94,
      y: 364,
      sortY: 364,
      layerOrder: 0,
    },
    // Sleeping golden dog (`chó vàng`) near Komorebi & sleeping tabby cat near Hẻm 18
    {
      id: "detail_sleeping_dog",
      spriteId: "sleeping_dog",
      category: "detail",
      renderPass: "ySorted",
      x: 64,
      y: 382,
      sortY: 382,
      layerOrder: 1,
    },
    {
      id: "detail_sleeping_cat",
      spriteId: "sleeping_cat",
      category: "detail",
      renderPass: "ySorted",
      x: 686,
      y: 374,
      sortY: 374,
      layerOrder: 1,
    },
    // Opposite foreground curb tropical planters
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
 * Pure, deterministic activity-to-scene engine for GitHem's 960x540 neighborhood.
 * `lightingMode` never enters the PRNG seed, preserving exact geometry across Day/Night.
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
  // Residence No. 17 demo lighting rule: warmly lit at night during active demo scenarios
  // (quiet/unavailable remain unlit; day shows unlit daytime room — no live coding claim!)
  const room17Lit =
    lightingMode === "night" && tier !== "quiet" && tier !== "unavailable";

  const tiles = buildGroundTilemap(rng);
  const wires = buildOverheadWires();
  const entities: SceneEntity[] = [
    ...buildStaticArchitecture(cafeOpen, room17Lit),
    ...buildPermanentDetails(cafeOpen),
  ];

  let seatedCustomers = 0;
  let standingCustomers = 0;
  let vehiclesCount = 0;
  let pedestriansCount = 0;
  let vendorCount = 0;

  if (tier === "quiet") {
    entities.push(
      {
        id: "prop_banhmi_closed",
        spriteId: "xe_banh_mi_closed",
        category: "prop",
        renderPass: "ySorted",
        x: 296,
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
    entities.push(
      {
        id: "prop_banhmi_cart",
        spriteId: "xe_banh_mi",
        category: "prop",
        renderPass: "ySorted",
        x: 296,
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
        id: "prop_cafe_menu_board",
        spriteId: "cafe_menu_board",
        category: "prop",
        renderPass: "ySorted",
        x: 394,
        y: 372,
        sortY: 372,
        layerOrder: 0,
      },
      {
        id: "prop_coffee_supplies",
        spriteId: "coffee_supplies",
        category: "prop",
        renderPass: "ySorted",
        x: 506,
        y: 366,
        sortY: 366,
        layerOrder: 0,
      },
      {
        id: "prop_electric_fan",
        spriteId: "electric_fan",
        category: "prop",
        renderPass: "ySorted",
        x: 482,
        y: 366,
        sortY: 366,
        layerOrder: 1,
        staticFrame: tier === "unavailable" ? 0 : undefined,
      },
    );

    if (tier === "unavailable") {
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
        // Student backpack casually resting beside café seating
        {
          id: "detail_student_backpack",
          spriteId: "student_backpack",
          category: "detail",
          renderPass: "ySorted",
          x: 332,
          y: 410,
          sortY: 410,
          layerOrder: 0,
        },
      );
      vendorCount += 1;

      if (tier === "medium" || tier === "high") {
        entities.push(
          {
            id: "char_banhmi_vendor",
            spriteId: "char_banhmi_vendor",
            category: "character",
            renderPass: "ySorted",
            x: 296,
            y: 364,
            sortY: 364,
            layerOrder: 1,
            groupId: "banhmi_group",
            animOffsetMs: 400,
          },
          {
            id: "char_mechanic",
            spriteId: "char_mechanic",
            category: "character",
            renderPass: "ySorted",
            x: 586,
            y: 366,
            sortY: 366,
            layerOrder: 1,
            animOffsetMs: 260,
          },
        );
        vendorCount += 2;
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

      const chosenVehicles = rng.shuffle(VEHICLE_POOL).slice(0, targetVehicles);
      const vehicleSlotSubset =
        targetVehicles === 2
          ? [VEHICLE_SLOTS[2]!, VEHICLE_SLOTS[5]!]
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

      const pedChoices = rng.shuffle(PEDESTRIAN_POOL);
      const pedSlots =
        targetPedestrians === 1
          ? [PEDESTRIAN_SLOTS[3]!]
          : targetPedestrians === 2
            ? [PEDESTRIAN_SLOTS[1]!, PEDESTRIAN_SLOTS[3]!]
            : [...PEDESTRIAN_SLOTS].slice(0, targetPedestrians);

      for (let i = 0; i < pedSlots.length; i++) {
        const slot = pedSlots[i]!;
        const spriteId: SpriteId =
          slot.id === "ped_4" ? "char_student_a" : pedChoices[i % pedChoices.length]!;
        entities.push({
          id: slot.id,
          spriteId,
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
          x: 652,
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
          x: 230,
          y: 368,
          sortY: 368,
          layerOrder: 0,
        },
        {
          id: "streak_chalkboard",
          spriteId: "streak_chalkboard",
          category: "prop",
          renderPass: "ySorted",
          x: 562,
          y: 374,
          sortY: 374,
          layerOrder: 0,
        },
      );
    }
  }

  // Night lighting across every Phase 1.2 landmark
  const lights: LightSource[] = [
    // Komorebi Bookshop warm cedar glow
    { id: "light_komorebi", x: 56, y: 316, radius: 74, color: "#ffd88f", intensity: 0.65, kind: "shopfront", flickerPhase: 0.3 },
    // Tiệm Tạp Hóa warm shopfront spill
    { id: "light_taphoa_shop", x: 184, y: 326, radius: 84, color: "#ffe6ad", intensity: 0.58, kind: "shopfront", flickerPhase: 0.7 },
    // Xe Bánh Mì tiny warm cart lamp
    { id: "light_banhmi_cart", x: 296, y: 350, radius: cafeOpen ? 54 : 24, color: "#ffd480", intensity: cafeOpen ? 0.6 : 0.22, kind: "cart", flickerPhase: 1.8 },
    // Central Cà Phê Hẻm glow
    { id: "light_cafe_bulb", x: 438, y: 318, radius: cafeOpen ? 102 : 44, color: "#ffd073", intensity: cafeOpen ? 0.92 : 0.34, kind: "bulb", flickerPhase: 0 },
    { id: "light_lantern_left", x: 378, y: 320, radius: 60, color: "#ff9b54", intensity: cafeOpen ? 0.7 : 0.36, kind: "lantern", flickerPhase: 1.4 },
    // Tiệm Sửa Xe cool fluorescent mechanic bay glow
    { id: "light_suaxe_bay", x: 586, y: 326, radius: 78, color: "#c2f0ef", intensity: 0.5, kind: "shopfront", flickerPhase: 2.2 },
    // Hẻm 18 side-alley sconce glow
    { id: "light_side_alley", x: 668, y: 266, radius: 56, color: "#ffd28a", intensity: 0.54, kind: "alley", flickerPhase: 1.1 },
    // Streetlamp near Hẻm 18 & HCMUTE entrance
    { id: "light_streetlamp_1", x: 718, y: 278, radius: 112, color: "#ffe4a8", intensity: 0.85, kind: "streetlamp", flickerPhase: 2.7 },
    // HCMUTE campus turquoise architectural accent + security booth glow
    { id: "light_hcmute_facade", x: 842, y: 204, radius: 112, color: "#8ce8e6", intensity: 0.42, kind: "shopfront", flickerPhase: 3.0 },
    { id: "light_hcmute_gate", x: 836, y: 326, radius: 88, color: "#ffe6ad", intensity: 0.58, kind: "shopfront", flickerPhase: 1.9 },
    // Upper residential windows
    { id: "light_win_komorebi", x: 84, y: 215, radius: 40, color: "#ffc971", intensity: 0.42, kind: "window", flickerPhase: 0.5 },
    { id: "light_win_taphoa", x: 149, y: 219, radius: 38, color: "#9ae8e5", intensity: 0.38, kind: "window", flickerPhase: 2.4 },
    { id: "light_win_cafe", x: 440, y: 258, radius: 48, color: "#ffd166", intensity: 0.56, kind: "window", flickerPhase: 2.1 },
    { id: "light_win_suaxe", x: 576, y: 227, radius: 38, color: "#9ae8e5", intensity: 0.36, kind: "window", flickerPhase: 3.3 },
  ];

  // Residence No. 17 upstairs room warm spill only when room17Lit is true!
  if (room17Lit) {
    lights.push({
      id: "light_room17_desk",
      x: 298,
      y: 206,
      radius: 58,
      color: "#ffd685",
      intensity: 0.72,
      kind: "window",
      flickerPhase: 1.3,
    });
  }

  if (cafeOpen && hasLongStreak) {
    lights.push(
      { id: "light_lantern_right", x: 502, y: 320, radius: 60, color: "#ff9b54", intensity: 0.72, kind: "lantern", flickerPhase: 0.9 },
      { id: "light_garland_cafe", x: 440, y: 312, radius: 74, color: "#ffe08a", intensity: 0.46, kind: "garland", flickerPhase: 1.9 },
      { id: "light_garland_alley", x: 688, y: 246, radius: 54, color: "#ffe08a", intensity: 0.5, kind: "garland", flickerPhase: 2.5 },
    );
  }

  const interactiveSpots: InteractiveSpot[] = [
    {
      id: "noticeboard",
      label: "Neighborhood Noticeboard",
      x: NOTICEBOARD_ANCHOR.x - 14,
      y: NOTICEBOARD_ANCHOR.y - 28,
      width: 28,
      height: 30,
    },
  ];

  return {
    width: SCENE_WIDTH,
    height: SCENE_HEIGHT,
    tileSize: TILE_SIZE,
    lightingMode,
    activityTier: tier,
    hasLongStreak,
    cafeOpen,
    room17Lit,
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
    interactiveSpots,
    waypoints: buildWaypoints(),
  };
}
