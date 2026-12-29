import {
  AssetSheetMeta,
  AssetSheetMetaSchema,
  SheetId,
  SpriteMetadata,
  SpriteMetadataSchema,
  TileMetadata,
  TileMetadataSchema,
} from "./types";

export const ASSET_SHEETS: Record<SheetId, AssetSheetMeta> = {
  ground: {
    id: "ground",
    url: "/assets/alley-v1/ground-tileset.png",
    fileName: "ground-tileset.png",
    width: 256,
    height: 96,
    description: "Seamless 32x32 sidewalk, curb, alley concrete, drain, and gutter tileset",
  },
  architecture: {
    id: "architecture",
    url: "/assets/alley-v1/architecture-sheet.png",
    fileName: "architecture-sheet.png",
    width: 512,
    height: 288,
    description: "Modular Vietnamese townhouses, signboard, awnings, shutter, pole, and skyline",
  },
  cafeProps: {
    id: "cafeProps",
    url: "/assets/alley-v1/cafe-props-sheet.png",
    fileName: "cafe-props-sheet.png",
    width: 256,
    height: 160,
    description: "Coffee stall counter, stools, tables, phin, drinks, fan, steam, and streak decor",
  },
  vehicles: {
    id: "vehicles",
    url: "/assets/alley-v1/vehicles-sheet.png",
    fileName: "vehicles-sheet.png",
    width: 256,
    height: 128,
    description: "Original Vietnamese step-through motorbikes, scooters, and utility bicycles",
  },
  characters: {
    id: "characters",
    url: "/assets/alley-v1/characters-sheet.png",
    fileName: "characters-sheet.png",
    width: 256,
    height: 96,
    description: "Café owner, seated customers, standing customer, and pedestrians",
  },
  details: {
    id: "details",
    url: "/assets/alley-v1/details-sheet.png",
    fileName: "details-sheet.png",
    width: 192,
    height: 96,
    description: "Sleeping cat, flowerpots, wall calendar, lantern, bulb, and trash bin",
  },
  neighborhoodBuildings: {
    id: "neighborhoodBuildings",
    url: "/assets/alley-v1/neighborhood-buildings-sheet.png",
    fileName: "neighborhood-buildings-sheet.png",
    width: 1024,
    height: 480,
    description: "Komorebi bookshop, grocery, Residence No. 17, repair shop, Hẻm 18, and HCMUTE landmark",
  },
  neighborhoodProps: {
    id: "neighborhoodProps",
    url: "/assets/alley-v1/neighborhood-props-sheet.png",
    fileName: "neighborhood-props-sheet.png",
    width: 256,
    height: 160,
    description: "Bánh mì cart, beverage crates, baskets, mechanic tools, dog, wall fan, antenna, vendor, mechanic",
  },
  personalLandmarks: {
    id: "personalLandmarks",
    url: "/assets/alley-v1/personal-landmarks-sheet.png",
    fileName: "personal-landmarks-sheet.png",
    width: 320,
    height: 224,
    description: "Komorebi tree & bench, seal café mascot, noticeboard, HCMUTE flagpole, campus board, students, micro-details",
  },
  livingActors: {
    id: "livingActors",
    url: "/assets/alley-v1/living-actors-sheet.png",
    fileName: "living-actors-sheet.png",
    width: 512,
    height: 320,
    description: "Animated walking NPCs, storefront workers, seated readers/drinkers, crouching mechanic, and road traffic riders",
  },
  animals: {
    id: "animals",
    url: "/assets/alley-v1/animals-sheet.png",
    fileName: "animals-sheet.png",
    width: 256,
    height: 128,
    description: "Independent neighborhood cats, golden dog, perched/flying birds, and falling leaf particles",
  },
};

export const TILE_REGISTRY = {
  sidewalk_clean: { id: "sidewalk_clean", sheet: "ground", col: 0, row: 0, size: 32 },
  sidewalk_weathered: { id: "sidewalk_weathered", sheet: "ground", col: 1, row: 0, size: 32 },
  sidewalk_moss_crack: { id: "sidewalk_moss_crack", sheet: "ground", col: 2, row: 0, size: 32 },
  curb_normal: { id: "curb_normal", sheet: "ground", col: 3, row: 0, size: 32 },
  curb_moss: { id: "curb_moss", sheet: "ground", col: 4, row: 0, size: 32 },
  curb_drain_notch: { id: "curb_drain_notch", sheet: "ground", col: 5, row: 0, size: 32 },
  sidewalk_wall_shadow: { id: "sidewalk_wall_shadow", sheet: "ground", col: 6, row: 0, size: 32 },
  doorway_threshold: { id: "doorway_threshold", sheet: "ground", col: 7, row: 0, size: 32 },

  concrete_a: { id: "concrete_a", sheet: "ground", col: 0, row: 1, size: 32 },
  concrete_b: { id: "concrete_b", sheet: "ground", col: 1, row: 1, size: 32 },
  concrete_c: { id: "concrete_c", sheet: "ground", col: 2, row: 1, size: 32 },
  concrete_d: { id: "concrete_d", sheet: "ground", col: 3, row: 1, size: 32 },
  concrete_manhole: { id: "concrete_manhole", sheet: "ground", col: 4, row: 1, size: 32 },
  concrete_drain_grate: { id: "concrete_drain_grate", sheet: "ground", col: 5, row: 1, size: 32 },
  concrete_damp_stain: { id: "concrete_damp_stain", sheet: "ground", col: 6, row: 1, size: 32 },
  concrete_oil_stain: { id: "concrete_oil_stain", sheet: "ground", col: 7, row: 1, size: 32 },

  fg_curb_normal: { id: "fg_curb_normal", sheet: "ground", col: 0, row: 2, size: 32 },
  fg_curb_cracked: { id: "fg_curb_cracked", sheet: "ground", col: 1, row: 2, size: 32 },
  fg_curb_moss: { id: "fg_curb_moss", sheet: "ground", col: 2, row: 2, size: 32 },
  alley_gutter_mid: { id: "alley_gutter_mid", sheet: "ground", col: 3, row: 2, size: 32 },
  alley_center_seam: { id: "alley_center_seam", sheet: "ground", col: 4, row: 2, size: 32 },
  leaf_litter_concrete: { id: "leaf_litter_concrete", sheet: "ground", col: 5, row: 2, size: 32 },
  paver_accent: { id: "paver_accent", sheet: "ground", col: 6, row: 2, size: 32 },
  wet_puddle_concrete: { id: "wet_puddle_concrete", sheet: "ground", col: 7, row: 2, size: 32 },
} as const satisfies Record<string, TileMetadata>;

export type TileId = keyof typeof TILE_REGISTRY;

export const SPRITE_REGISTRY = {
  // Architecture
  townhouse_left: {
    id: "townhouse_left", sheet: "architecture", x: 0, y: 0, w: 140, h: 126, anchorX: 0, anchorY: 126,
    description: "Weathered ochre townhouse with balcony, exposed brick, and folded accordion gate",
  },
  townhouse_cafe: {
    id: "townhouse_cafe", sheet: "architecture", x: 144, y: 0, w: 192, h: 126, anchorX: 0, anchorY: 126,
    description: "Central café townhouse with open frontage, interior shelves, and bougainvillea balcony",
  },
  townhouse_right: {
    id: "townhouse_right", sheet: "architecture", x: 340, y: 0, w: 148, h: 126, anchorX: 0, anchorY: 126,
    description: "Faded mint townhouse with rolling shutter, drainpipe, and deep side-alley mouth",
  },
  rooftop_water_tank: {
    id: "rooftop_water_tank", sheet: "architecture", x: 0, y: 134, w: 36, h: 28, anchorX: 18, anchorY: 28,
    description: "Stainless steel cylindrical rooftop water tank on tripod stand",
  },
  cafe_signboard: {
    id: "cafe_signboard", sheet: "architecture", x: 44, y: 134, w: 84, h: 20, anchorX: 42, anchorY: 20,
    description: "Hand-painted vintage wooden signboard reading CÀ PHÊ HẺM",
  },
  cafe_awning_open: {
    id: "cafe_awning_open", sheet: "architecture", x: 136, y: 134, w: 144, h: 28, anchorX: 0, anchorY: 0,
    description: "Extended striped red-and-cream canvas awning with scalloped valance",
  },
  cafe_awning_closed: {
    id: "cafe_awning_closed", sheet: "architecture", x: 288, y: 134, w: 144, h: 14, anchorX: 0, anchorY: 0,
    description: "Folded canvas awning when café is closed",
  },
  cafe_shutter_closed: {
    id: "cafe_shutter_closed", sheet: "architecture", x: 0, y: 170, w: 144, h: 54, anchorX: 0, anchorY: 54,
    description: "Closed teal accordion iron shutter with padlock",
  },
  utility_pole: {
    id: "utility_pole", sheet: "architecture", x: 156, y: 168, w: 36, h: 120, anchorX: 16, anchorY: 118,
    description: "Concrete alley utility pole with streetlamp, transformer box, and rungs",
  },
  window_lit_warm_sm: {
    id: "window_lit_warm_sm", sheet: "architecture", x: 200, y: 170, w: 26, h: 28, anchorX: 0, anchorY: 0,
    description: "Warm amber night-time lit window overlay (small)",
  },
  window_lit_warm_lg: {
    id: "window_lit_warm_lg", sheet: "architecture", x: 232, y: 170, w: 32, h: 30, anchorX: 0, anchorY: 0,
    description: "Warm amber night-time lit window overlay (large)",
  },
  window_lit_cool: {
    id: "window_lit_cool", sheet: "architecture", x: 270, y: 170, w: 26, h: 26, anchorX: 0, anchorY: 0,
    description: "Cool fluorescent tube night-time lit neighbor window",
  },
  skyline_distant: {
    id: "skyline_distant", sheet: "architecture", x: 208, y: 236, w: 240, h: 48, anchorX: 0, anchorY: 48,
    description: "Tileable hazy distant Saigon rooftop silhouette",
  },

  // Café props
  cafe_counter: {
    id: "cafe_counter", sheet: "cafeProps", x: 0, y: 0, w: 58, h: 36, anchorX: 29, anchorY: 34,
    footprint: { w: 54, h: 14, offsetX: -27, offsetY: -12 },
  },
  table_low: {
    id: "table_low", sheet: "cafeProps", x: 64, y: 0, w: 24, h: 18, anchorX: 12, anchorY: 16,
    footprint: { w: 20, h: 10, offsetX: -10, offsetY: -9 },
  },
  stool_red: {
    id: "stool_red", sheet: "cafeProps", x: 96, y: 0, w: 12, h: 12, anchorX: 6, anchorY: 11,
    footprint: { w: 10, h: 6, offsetX: -5, offsetY: -5 },
  },
  stool_blue: {
    id: "stool_blue", sheet: "cafeProps", x: 112, y: 0, w: 12, h: 12, anchorX: 6, anchorY: 11,
    footprint: { w: 10, h: 6, offsetX: -5, offsetY: -5 },
  },
  stool_stack_red: {
    id: "stool_stack_red", sheet: "cafeProps", x: 128, y: 0, w: 14, h: 22, anchorX: 7, anchorY: 21,
    footprint: { w: 12, h: 8, offsetX: -6, offsetY: -7 },
  },
  stool_stack_blue: {
    id: "stool_stack_blue", sheet: "cafeProps", x: 148, y: 0, w: 14, h: 22, anchorX: 7, anchorY: 21,
    footprint: { w: 12, h: 8, offsetX: -6, offsetY: -7 },
  },
  coffee_phin: { id: "coffee_phin", sheet: "cafeProps", x: 168, y: 0, w: 10, h: 12, anchorX: 5, anchorY: 11 },
  iced_coffee: { id: "iced_coffee", sheet: "cafeProps", x: 184, y: 0, w: 8, h: 10, anchorX: 4, anchorY: 9 },
  tea_container: { id: "tea_container", sheet: "cafeProps", x: 198, y: 0, w: 12, h: 14, anchorX: 6, anchorY: 13 },
  thermos: { id: "thermos", sheet: "cafeProps", x: 216, y: 0, w: 10, h: 16, anchorX: 5, anchorY: 15 },
  metal_tray: { id: "metal_tray", sheet: "cafeProps", x: 232, y: 0, w: 16, h: 10, anchorX: 8, anchorY: 9 },
  electric_fan: {
    id: "electric_fan", sheet: "cafeProps", x: 0, y: 40, w: 16, h: 24, anchorX: 8, anchorY: 22,
    animation: { frames: 4, frameDurationMs: 140, frameStrideX: 16, frameStrideY: 0 },
  },
  coffee_steam: {
    id: "coffee_steam", sheet: "cafeProps", x: 72, y: 40, w: 12, h: 16, anchorX: 6, anchorY: 15,
    animation: { frames: 4, frameDurationMs: 360, frameStrideX: 12, frameStrideY: 0 },
  },
  newspaper: { id: "newspaper", sheet: "cafeProps", x: 128, y: 40, w: 12, h: 8, anchorX: 6, anchorY: 7 },
  coffee_supplies: {
    id: "coffee_supplies", sheet: "cafeProps", x: 148, y: 40, w: 20, h: 16, anchorX: 10, anchorY: 15,
    footprint: { w: 18, h: 8, offsetX: -9, offsetY: -7 },
  },
  streak_chalkboard: {
    id: "streak_chalkboard", sheet: "cafeProps", x: 176, y: 40, w: 16, h: 22, anchorX: 8, anchorY: 21,
    footprint: { w: 14, h: 7, offsetX: -7, offsetY: -6 },
  },
  streak_blossom_pot: {
    id: "streak_blossom_pot", sheet: "cafeProps", x: 200, y: 40, w: 22, h: 30, anchorX: 11, anchorY: 28,
    footprint: { w: 14, h: 8, offsetX: -7, offsetY: -7 },
  },
  streak_string_lights: {
    id: "streak_string_lights", sheet: "cafeProps", x: 0, y: 80, w: 140, h: 18, anchorX: 0, anchorY: 0,
    animation: { frames: 2, frameDurationMs: 900, frameStrideX: 0, frameStrideY: 18 },
  },

  // Vehicles
  motorbike_maroon: {
    id: "motorbike_maroon", sheet: "vehicles", x: 0, y: 0, w: 40, h: 26, anchorX: 20, anchorY: 24,
    footprint: { w: 36, h: 10, offsetX: -18, offsetY: -9 },
  },
  motorbike_green: {
    id: "motorbike_green", sheet: "vehicles", x: 48, y: 0, w: 40, h: 26, anchorX: 20, anchorY: 24,
    footprint: { w: 36, h: 10, offsetX: -18, offsetY: -9 },
  },
  motorbike_navy: {
    id: "motorbike_navy", sheet: "vehicles", x: 96, y: 0, w: 40, h: 26, anchorX: 20, anchorY: 24,
    footprint: { w: 36, h: 10, offsetX: -18, offsetY: -9 },
  },
  scooter_cream: {
    id: "scooter_cream", sheet: "vehicles", x: 0, y: 34, w: 38, h: 26, anchorX: 19, anchorY: 24,
    footprint: { w: 34, h: 10, offsetX: -17, offsetY: -9 },
  },
  scooter_mint: {
    id: "scooter_mint", sheet: "vehicles", x: 48, y: 34, w: 38, h: 26, anchorX: 19, anchorY: 24,
    footprint: { w: 34, h: 10, offsetX: -17, offsetY: -9 },
  },
  bicycle_blue: {
    id: "bicycle_blue", sheet: "vehicles", x: 0, y: 68, w: 36, h: 24, anchorX: 18, anchorY: 22,
    footprint: { w: 32, h: 8, offsetX: -16, offsetY: -7 },
  },
  bicycle_red: {
    id: "bicycle_red", sheet: "vehicles", x: 48, y: 68, w: 36, h: 24, anchorX: 18, anchorY: 22,
    footprint: { w: 32, h: 8, offsetX: -16, offsetY: -7 },
  },

  // Characters
  char_owner: {
    id: "char_owner", sheet: "characters", x: 0, y: 0, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 1100, frameStrideX: 18, frameStrideY: 0 },
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },
  char_standing_a: {
    id: "char_standing_a", sheet: "characters", x: 40, y: 0, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 1250, frameStrideX: 18, frameStrideY: 0 },
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },
  char_pedestrian_a: {
    id: "char_pedestrian_a", sheet: "characters", x: 80, y: 0, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 900, frameStrideX: 18, frameStrideY: 0 },
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },
  char_pedestrian_b: {
    id: "char_pedestrian_b", sheet: "characters", x: 120, y: 0, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 950, frameStrideX: 18, frameStrideY: 0 },
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },
  char_seated_a: {
    id: "char_seated_a", sheet: "characters", x: 0, y: 40, w: 18, h: 28, anchorX: 9, anchorY: 27,
    animation: { frames: 2, frameDurationMs: 1500, frameStrideX: 18, frameStrideY: 0 },
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },
  char_seated_b: {
    id: "char_seated_b", sheet: "characters", x: 40, y: 40, w: 18, h: 28, anchorX: 9, anchorY: 27,
    animation: { frames: 2, frameDurationMs: 1700, frameStrideX: 18, frameStrideY: 0 },
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },
  char_seated_c: {
    id: "char_seated_c", sheet: "characters", x: 80, y: 40, w: 18, h: 28, anchorX: 9, anchorY: 27,
    animation: { frames: 2, frameDurationMs: 1400, frameStrideX: 18, frameStrideY: 0 },
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },

  // Small environmental details
  sleeping_cat: {
    id: "sleeping_cat", sheet: "details", x: 0, y: 0, w: 18, h: 12, anchorX: 9, anchorY: 11,
    animation: { frames: 2, frameDurationMs: 1600, frameStrideX: 18, frameStrideY: 0 },
    footprint: { w: 14, h: 6, offsetX: -7, offsetY: -5 },
  },
  flowerpot_bougainvillea: {
    id: "flowerpot_bougainvillea", sheet: "details", x: 44, y: 0, w: 18, h: 24, anchorX: 9, anchorY: 23,
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },
  flowerpot_fern: {
    id: "flowerpot_fern", sheet: "details", x: 68, y: 0, w: 16, h: 20, anchorX: 8, anchorY: 19,
    footprint: { w: 10, h: 6, offsetX: -5, offsetY: -5 },
  },
  flowerpot_terracotta: {
    id: "flowerpot_terracotta", sheet: "details", x: 92, y: 0, w: 14, h: 18, anchorX: 7, anchorY: 17,
    footprint: { w: 10, h: 6, offsetX: -5, offsetY: -5 },
  },
  wall_calendar: { id: "wall_calendar", sheet: "details", x: 114, y: 0, w: 10, h: 14, anchorX: 5, anchorY: 7 },
  hanging_lantern: {
    id: "hanging_lantern", sheet: "details", x: 132, y: 0, w: 14, h: 20, anchorX: 6, anchorY: 0,
    animation: { frames: 2, frameDurationMs: 1200, frameStrideX: 14, frameStrideY: 0 },
  },
  hanging_bulb: {
    id: "hanging_bulb", sheet: "details", x: 164, y: 0, w: 10, h: 14, anchorX: 4, anchorY: 0,
    animation: { frames: 2, frameDurationMs: 950, frameStrideX: 10, frameStrideY: 0 },
  },
  trash_bin: {
    id: "trash_bin", sheet: "details", x: 0, y: 32, w: 16, h: 20, anchorX: 8, anchorY: 19,
    footprint: { w: 12, h: 7, offsetX: -6, offsetY: -6 },
  },

  // Phase 1.2 Personal Landmarks & Neighborhood Buildings
  bldg_komorebi: {
    id: "bldg_komorebi", sheet: "neighborhoodBuildings", x: 0, y: 22, w: 118, h: 178, anchorX: 0, anchorY: 178,
    description: "Japanese-inspired secondhand bookshop (木漏れ日 / Komorebi) with indigo noren and bookcases",
  },
  bldg_tap_hoa: {
    id: "bldg_tap_hoa", sheet: "neighborhoodBuildings", x: 128, y: 28, w: 134, h: 172, anchorX: 0, anchorY: 172,
    description: "Dusty-blue 2-story neighborhood grocery (TẠP HÓA) with awning and stocked shelves",
  },
  bldg_residence_17: {
    id: "bldg_residence_17", sheet: "neighborhoodBuildings", x: 272, y: 8, w: 92, h: 192, anchorX: 0, anchorY: 192,
    description: "Residence No. 17 peach-terracotta townhouse with panoramic upstairs study window",
  },
  res17_room_unlit: {
    id: "res17_room_unlit", sheet: "neighborhoodBuildings", x: 272, y: 220, w: 54, h: 42, anchorX: 0, anchorY: 0,
    description: "Residence No. 17 unlit study room interior",
  },
  res17_room_lit: {
    id: "res17_room_lit", sheet: "neighborhoodBuildings", x: 334, y: 220, w: 54, h: 42, anchorX: 0, anchorY: 0,
    description: "Residence No. 17 warmly lit study room interior",
  },
  komorebi_interior_lit: {
    id: "komorebi_interior_lit", sheet: "neighborhoodBuildings", x: 400, y: 220, w: 94, h: 66, anchorX: 0, anchorY: 0,
    description: "Warm interior night glow overlay for Komorebi Bookshop",
  },
  bldg_sua_xe: {
    id: "bldg_sua_xe", sheet: "neighborhoodBuildings", x: 376, y: 38, w: 118, h: 162, anchorX: 0, anchorY: 162,
    description: "Sage-mint motorbike repair shop (SỬA XE) with shaded right side wall facing Hẻm 18",
  },
  side_alley_receding: {
    id: "side_alley_receding", sheet: "neighborhoodBuildings", x: 504, y: 56, w: 68, h: 144, anchorX: 0, anchorY: 144,
    description: "Three-quarter perspective receding side alley (Hẻm 18)",
  },
  bldg_hcmute_campus: {
    id: "bldg_hcmute_campus", sheet: "neighborhoodBuildings", x: 584, y: 0, w: 238, h: 228, anchorX: 0, anchorY: 228,
    description: "HCMUTE landmark with turquoise glass central building, white columns, entrance gate, security booth, trees, and parking",
  },
  hcmute_lit_windows: {
    id: "hcmute_lit_windows", sheet: "neighborhoodBuildings", x: 584, y: 240, w: 182, h: 108, anchorX: 0, anchorY: 0,
    description: "Night-mode emissive lit glass bays for HCMUTE central building",
  },

  // Phase 1.2 Personal Landmarks & Cultural Props
  komorebi_tree: {
    id: "komorebi_tree", sheet: "personalLandmarks", x: 0, y: 0, w: 46, h: 68, anchorX: 23, anchorY: 64,
    footprint: { w: 14, h: 6, offsetX: -7, offsetY: -5 },
  },
  komorebi_dapple: {
    id: "komorebi_dapple", sheet: "personalLandmarks", x: 52, y: 0, w: 76, h: 28, anchorX: 0, anchorY: 0,
  },
  seal_cafe_sign: {
    id: "seal_cafe_sign", sheet: "personalLandmarks", x: 136, y: 0, w: 24, h: 28, anchorX: 12, anchorY: 26,
    footprint: { w: 18, h: 8, offsetX: -9, offsetY: -7 },
  },
  seal_cafe_emblem: {
    id: "seal_cafe_emblem", sheet: "personalLandmarks", x: 168, y: 0, w: 18, h: 16, anchorX: 9, anchorY: 8,
  },
  noticeboard_hem: {
    id: "noticeboard_hem", sheet: "personalLandmarks", x: 194, y: 0, w: 28, h: 30, anchorX: 14, anchorY: 28,
    footprint: { w: 22, h: 8, offsetX: -11, offsetY: -7 },
  },
  hcmute_flag: {
    id: "hcmute_flag", sheet: "personalLandmarks", x: 230, y: 0, w: 16, h: 48, anchorX: 3, anchorY: 46,
    animation: { frames: 2, frameDurationMs: 650, frameStrideX: 16, frameStrideY: 0 },
  },
  bike_rack: {
    id: "bike_rack", sheet: "personalLandmarks", x: 270, y: 0, w: 34, h: 16, anchorX: 17, anchorY: 14,
    footprint: { w: 30, h: 7, offsetX: -15, offsetY: -6 },
  },
  public_phone_booth: {
    id: "public_phone_booth", sheet: "personalLandmarks", x: 52, y: 34, w: 22, h: 36, anchorX: 11, anchorY: 34,
    footprint: { w: 18, h: 8, offsetX: -9, offsetY: -7 },
  },
  wire_bird: {
    id: "wire_bird", sheet: "personalLandmarks", x: 82, y: 36, w: 10, h: 10, anchorX: 5, anchorY: 8,
    animation: { frames: 2, frameDurationMs: 1400, frameStrideX: 10, frameStrideY: 0 },
  },
  balcony_laundry: {
    id: "balcony_laundry", sheet: "personalLandmarks", x: 110, y: 36, w: 46, h: 16, anchorX: 0, anchorY: 0,
    animation: { frames: 2, frameDurationMs: 1600, frameStrideX: 0, frameStrideY: 16 },
  },
  wall_clock: {
    id: "wall_clock", sheet: "personalLandmarks", x: 168, y: 24, w: 10, h: 10, anchorX: 5, anchorY: 5,
  },
  student_backpack: {
    id: "student_backpack", sheet: "personalLandmarks", x: 168, y: 42, w: 12, h: 14, anchorX: 6, anchorY: 12,
  },
  cafe_menu_board: {
    id: "cafe_menu_board", sheet: "personalLandmarks", x: 194, y: 38, w: 18, h: 22, anchorX: 9, anchorY: 20,
    footprint: { w: 14, h: 6, offsetX: -7, offsetY: -5 },
  },
  char_student_a: {
    id: "char_student_a", sheet: "personalLandmarks", x: 0, y: 88, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 1000, frameStrideX: 18, frameStrideY: 0 },
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },
  char_student_b: {
    id: "char_student_b", sheet: "personalLandmarks", x: 44, y: 88, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 1080, frameStrideX: 18, frameStrideY: 0 },
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },

  // Phase 1.3 Personal Landmarks & Micro-Details
  komorebi_bench: {
    id: "komorebi_bench", sheet: "personalLandmarks", x: 0, y: 132, w: 34, h: 16, anchorX: 17, anchorY: 14,
    footprint: { w: 30, h: 7, offsetX: -15, offsetY: -6 },
  },
  wind_chime: {
    id: "wind_chime", sheet: "personalLandmarks", x: 44, y: 132, w: 10, h: 16, anchorX: 5, anchorY: 0,
    animation: { frames: 2, frameDurationMs: 850, frameStrideX: 10, frameStrideY: 0 },
  },
  ceiling_fan: {
    id: "ceiling_fan", sheet: "personalLandmarks", x: 72, y: 132, w: 24, h: 10, anchorX: 12, anchorY: 0,
    animation: { frames: 2, frameDurationMs: 170, frameStrideX: 24, frameStrideY: 0 },
  },
  hcmute_noticeboard: {
    id: "hcmute_noticeboard", sheet: "personalLandmarks", x: 132, y: 132, w: 22, h: 22, anchorX: 11, anchorY: 21,
    footprint: { w: 18, h: 6, offsetX: -9, offsetY: -5 },
  },
  recycling_bin: {
    id: "recycling_bin", sheet: "personalLandmarks", x: 164, y: 132, w: 14, h: 18, anchorX: 7, anchorY: 17,
    footprint: { w: 10, h: 6, offsetX: -5, offsetY: -5 },
  },
  motorbike_helmet: { id: "motorbike_helmet", sheet: "personalLandmarks", x: 188, y: 132, w: 10, h: 10, anchorX: 5, anchorY: 9 },
  newspaper_stack: {
    id: "newspaper_stack", sheet: "personalLandmarks", x: 206, y: 132, w: 14, h: 12, anchorX: 7, anchorY: 11,
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },
  delivery_box: {
    id: "delivery_box", sheet: "personalLandmarks", x: 228, y: 132, w: 16, h: 14, anchorX: 8, anchorY: 13,
    footprint: { w: 14, h: 6, offsetX: -7, offsetY: -5 },
  },
  utility_meter: { id: "utility_meter", sheet: "personalLandmarks", x: 254, y: 132, w: 10, h: 14, anchorX: 5, anchorY: 7 },
  tea_glass: { id: "tea_glass", sheet: "personalLandmarks", x: 272, y: 132, w: 8, h: 10, anchorX: 4, anchorY: 9 },
  iced_coffee_seal: { id: "iced_coffee_seal", sheet: "personalLandmarks", x: 288, y: 132, w: 8, h: 10, anchorX: 4, anchorY: 9 },

  // Phase 1.3 Living Actors (4-frame walking cycles)
  npc_student_a_walk: {
    id: "npc_student_a_walk", sheet: "livingActors", x: 0, y: 0, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 4, frameDurationMs: 190, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_student_b_walk: {
    id: "npc_student_b_walk", sheet: "livingActors", x: 80, y: 0, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 4, frameDurationMs: 195, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_pedestrian_a_walk: {
    id: "npc_pedestrian_a_walk", sheet: "livingActors", x: 160, y: 0, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 4, frameDurationMs: 210, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_pedestrian_b_walk: {
    id: "npc_pedestrian_b_walk", sheet: "livingActors", x: 240, y: 0, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 4, frameDurationMs: 205, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_shopper_bag_walk: {
    id: "npc_shopper_bag_walk", sheet: "livingActors", x: 320, y: 0, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 4, frameDurationMs: 215, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_coffee_cust_walk: {
    id: "npc_coffee_cust_walk", sheet: "livingActors", x: 400, y: 0, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 4, frameDurationMs: 205, frameStrideX: 18, frameStrideY: 0 },
  },

  // Phase 1.3 Storefront Action & Idle Actors
  npc_student_a_idle: {
    id: "npc_student_a_idle", sheet: "livingActors", x: 0, y: 40, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 1100, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_student_b_idle: {
    id: "npc_student_b_idle", sheet: "livingActors", x: 44, y: 40, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 1150, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_barista_work: {
    id: "npc_barista_work", sheet: "livingActors", x: 88, y: 40, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 780, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_banhmi_vendor_work: {
    id: "npc_banhmi_vendor_work", sheet: "livingActors", x: 132, y: 40, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 700, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_grocery_owner_idle: {
    id: "npc_grocery_owner_idle", sheet: "livingActors", x: 176, y: 40, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 1200, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_bookstore_owner_idle: {
    id: "npc_bookstore_owner_idle", sheet: "livingActors", x: 220, y: 40, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 1350, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_coffee_cust_drink: {
    id: "npc_coffee_cust_drink", sheet: "livingActors", x: 0, y: 80, w: 18, h: 28, anchorX: 9, anchorY: 27,
    animation: { frames: 2, frameDurationMs: 1400, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_reader_sit: {
    id: "npc_reader_sit", sheet: "livingActors", x: 44, y: 80, w: 18, h: 28, anchorX: 9, anchorY: 27,
    animation: { frames: 2, frameDurationMs: 1800, frameStrideX: 18, frameStrideY: 0 },
  },
  npc_mechanic_work: {
    id: "npc_mechanic_work", sheet: "livingActors", x: 88, y: 80, w: 20, h: 28, anchorX: 10, anchorY: 27,
    animation: { frames: 2, frameDurationMs: 650, frameStrideX: 20, frameStrideY: 0 },
  },

  // Phase 1.3 Directional Road Traffic Riders
  traffic_motorbike_a: {
    id: "traffic_motorbike_a", sheet: "livingActors", x: 0, y: 120, w: 42, h: 32, anchorX: 21, anchorY: 30,
    animation: { frames: 2, frameDurationMs: 140, frameStrideX: 42, frameStrideY: 0 },
  },
  traffic_motorbike_b: {
    id: "traffic_motorbike_b", sheet: "livingActors", x: 96, y: 120, w: 42, h: 32, anchorX: 21, anchorY: 30,
    animation: { frames: 2, frameDurationMs: 140, frameStrideX: 42, frameStrideY: 0 },
  },
  traffic_delivery_rider: {
    id: "traffic_delivery_rider", sheet: "livingActors", x: 192, y: 120, w: 44, h: 32, anchorX: 22, anchorY: 30,
    animation: { frames: 2, frameDurationMs: 140, frameStrideX: 44, frameStrideY: 0 },
  },
  traffic_cyclist: {
    id: "traffic_cyclist", sheet: "livingActors", x: 296, y: 120, w: 38, h: 32, anchorX: 19, anchorY: 30,
    animation: { frames: 2, frameDurationMs: 180, frameStrideX: 38, frameStrideY: 0 },
  },

  // Phase 1.3 Independent Animals & Ambient Falling Leaf
  animal_cat_walk: {
    id: "animal_cat_walk", sheet: "animals", x: 0, y: 0, w: 18, h: 14, anchorX: 9, anchorY: 13,
    animation: { frames: 2, frameDurationMs: 240, frameStrideX: 18, frameStrideY: 0 },
  },
  animal_cat_sit: {
    id: "animal_cat_sit", sheet: "animals", x: 44, y: 0, w: 18, h: 14, anchorX: 9, anchorY: 13,
    animation: { frames: 2, frameDurationMs: 750, frameStrideX: 18, frameStrideY: 0 },
  },
  animal_cat_sleep: {
    id: "animal_cat_sleep", sheet: "animals", x: 88, y: 0, w: 18, h: 14, anchorX: 9, anchorY: 13,
    animation: { frames: 2, frameDurationMs: 1500, frameStrideX: 18, frameStrideY: 0 },
  },
  animal_cat_stretch: {
    id: "animal_cat_stretch", sheet: "animals", x: 132, y: 0, w: 18, h: 14, anchorX: 9, anchorY: 13,
    animation: { frames: 2, frameDurationMs: 650, frameStrideX: 18, frameStrideY: 0 },
  },
  animal_dog_walk: {
    id: "animal_dog_walk", sheet: "animals", x: 0, y: 28, w: 22, h: 16, anchorX: 11, anchorY: 15,
    animation: { frames: 2, frameDurationMs: 280, frameStrideX: 22, frameStrideY: 0 },
  },
  animal_dog_sit: {
    id: "animal_dog_sit", sheet: "animals", x: 52, y: 28, w: 22, h: 16, anchorX: 11, anchorY: 15,
    animation: { frames: 2, frameDurationMs: 700, frameStrideX: 22, frameStrideY: 0 },
  },
  animal_dog_lie: {
    id: "animal_dog_lie", sheet: "animals", x: 104, y: 28, w: 22, h: 16, anchorX: 11, anchorY: 15,
    animation: { frames: 2, frameDurationMs: 1600, frameStrideX: 22, frameStrideY: 0 },
  },
  animal_bird_perch: {
    id: "animal_bird_perch", sheet: "animals", x: 0, y: 60, w: 12, h: 10, anchorX: 6, anchorY: 9,
    animation: { frames: 2, frameDurationMs: 1200, frameStrideX: 12, frameStrideY: 0 },
  },
  animal_bird_fly: {
    id: "animal_bird_fly", sheet: "animals", x: 32, y: 60, w: 12, h: 10, anchorX: 6, anchorY: 9,
    animation: { frames: 2, frameDurationMs: 160, frameStrideX: 12, frameStrideY: 0 },
  },
  fx_falling_leaf: {
    id: "fx_falling_leaf", sheet: "animals", x: 64, y: 60, w: 6, h: 6, anchorX: 3, anchorY: 3,
    animation: { frames: 2, frameDurationMs: 420, frameStrideX: 6, frameStrideY: 0 },
  },

  // Phase 1.1 Neighborhood Expansion Props & Characters
  xe_banh_mi: {
    id: "xe_banh_mi", sheet: "neighborhoodProps", x: 0, y: 0, w: 44, h: 42, anchorX: 22, anchorY: 40,
    footprint: { w: 38, h: 12, offsetX: -19, offsetY: -11 },
  },
  xe_banh_mi_closed: {
    id: "xe_banh_mi_closed", sheet: "neighborhoodProps", x: 52, y: 4, w: 44, h: 38, anchorX: 22, anchorY: 36,
    footprint: { w: 38, h: 12, offsetX: -19, offsetY: -11 },
  },
  beverage_crates: {
    id: "beverage_crates", sheet: "neighborhoodProps", x: 104, y: 0, w: 24, h: 22, anchorX: 12, anchorY: 21,
    footprint: { w: 20, h: 8, offsetX: -10, offsetY: -7 },
  },
  hanging_baskets: {
    id: "hanging_baskets", sheet: "neighborhoodProps", x: 136, y: 0, w: 28, h: 18, anchorX: 14, anchorY: 0,
  },
  repair_tools_prop: {
    id: "repair_tools_prop", sheet: "neighborhoodProps", x: 172, y: 0, w: 28, h: 22, anchorX: 14, anchorY: 21,
    footprint: { w: 24, h: 8, offsetX: -12, offsetY: -7 },
  },
  wall_fan_mounted: {
    id: "wall_fan_mounted", sheet: "neighborhoodProps", x: 208, y: 0, w: 14, h: 16, anchorX: 7, anchorY: 8,
    animation: { frames: 2, frameDurationMs: 220, frameStrideX: 14, frameStrideY: 0 },
  },
  sleeping_dog: {
    id: "sleeping_dog", sheet: "neighborhoodProps", x: 0, y: 52, w: 22, h: 14, anchorX: 11, anchorY: 13,
    animation: { frames: 2, frameDurationMs: 1750, frameStrideX: 22, frameStrideY: 0 },
    footprint: { w: 18, h: 6, offsetX: -9, offsetY: -5 },
  },
  street_sign_hem: {
    id: "street_sign_hem", sheet: "neighborhoodProps", x: 52, y: 52, w: 20, h: 12, anchorX: 10, anchorY: 6,
  },
  rooftop_antenna: {
    id: "rooftop_antenna", sheet: "neighborhoodProps", x: 80, y: 50, w: 20, h: 26, anchorX: 10, anchorY: 26,
  },
  foreground_planter: {
    id: "foreground_planter", sheet: "neighborhoodProps", x: 112, y: 48, w: 36, h: 26, anchorX: 18, anchorY: 24,
    footprint: { w: 32, h: 10, offsetX: -16, offsetY: -9 },
  },
  char_banhmi_vendor: {
    id: "char_banhmi_vendor", sheet: "neighborhoodProps", x: 0, y: 88, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 1200, frameStrideX: 18, frameStrideY: 0 },
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },
  char_mechanic: {
    id: "char_mechanic", sheet: "neighborhoodProps", x: 44, y: 88, w: 18, h: 32, anchorX: 9, anchorY: 31,
    animation: { frames: 2, frameDurationMs: 1350, frameStrideX: 18, frameStrideY: 0 },
    footprint: { w: 12, h: 6, offsetX: -6, offsetY: -5 },
  },
  streak_alley_garland: {
    id: "streak_alley_garland", sheet: "neighborhoodProps", x: 96, y: 88, w: 74, h: 16, anchorX: 0, anchorY: 0,
    animation: { frames: 2, frameDurationMs: 900, frameStrideX: 0, frameStrideY: 16 },
  },
} as const satisfies Record<string, SpriteMetadata>;

export type SpriteId = keyof typeof SPRITE_REGISTRY;

export type { SheetId, SpriteMetadata, TileMetadata } from "./types";

export const SPRITE_REGISTRY_MAP: Record<SpriteId, SpriteMetadata> = SPRITE_REGISTRY;

export function getSpriteMeta(id: SpriteId): SpriteMetadata {
  return SPRITE_REGISTRY_MAP[id];
}

/**
 * Validates all sheet metadata, tile coordinates, and sprite bounding boxes
 * (including animation frames). Pure function with zero DOM/Node dependencies.
 */
export function validateAssetRegistry(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  for (const [key, sheet] of Object.entries(ASSET_SHEETS)) {
    const parsed = AssetSheetMetaSchema.safeParse(sheet);
    if (!parsed.success) {
      errors.push(`Sheet "${key}" failed schema validation: ${parsed.error.message}`);
    }
  }

  for (const [key, tile] of Object.entries(TILE_REGISTRY)) {
    const parsed = TileMetadataSchema.safeParse(tile);
    if (!parsed.success) {
      errors.push(`Tile "${key}" failed schema validation: ${parsed.error.message}`);
      continue;
    }
    const sheet = ASSET_SHEETS[tile.sheet];
    if ((tile.col + 1) * tile.size > sheet.width || (tile.row + 1) * tile.size > sheet.height) {
      errors.push(`Tile "${key}" (${tile.col},${tile.row}) exceeds sheet "${tile.sheet}" bounds`);
    }
  }

  for (const [key, sprite] of Object.entries(SPRITE_REGISTRY_MAP)) {
    const parsed = SpriteMetadataSchema.safeParse(sprite);
    if (!parsed.success) {
      errors.push(`Sprite "${key}" failed schema validation: ${parsed.error.message}`);
      continue;
    }
    const sheet = ASSET_SHEETS[sprite.sheet];
    const frames = sprite.animation?.frames ?? 1;
    const strideX = sprite.animation?.frameStrideX ?? 0;
    const strideY = sprite.animation?.frameStrideY ?? 0;
    const maxX = sprite.x + strideX * (frames - 1) + sprite.w;
    const maxY = sprite.y + strideY * (frames - 1) + sprite.h;

    if (maxX > sheet.width || maxY > sheet.height) {
      errors.push(
        `Sprite "${key}" frame bounds (${maxX}x${maxY}) exceed sheet "${sprite.sheet}" (${sheet.width}x${sheet.height})`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}
