import type { TileId } from "@/assets/registry";
import type { DeterministicRng } from "./prng";

export const SCENE_WIDTH = 960;
export const SCENE_HEIGHT = 540;
export const TILE_SIZE = 32;
export const GROUND_START_Y = 348; // 348 + 6 * 32 = 540
export const TILE_COLS = SCENE_WIDTH / TILE_SIZE; // 30
export const TILE_ROWS = (SCENE_HEIGHT - GROUND_START_Y) / TILE_SIZE; // 6

export interface GroundTilePlacement {
  col: number;
  row: number;
  x: number;
  y: number;
  tileId: TileId;
}

/**
 * Generates a deterministic 30x6 seamless ground tilemap aligned strictly to 32x32.
 *  - Row 0 (y=348..380): Building thresholds, Hẻm 18 mouth (cols 20..22), HCMUTE student pathway (cols 25..27)
 *  - Row 1 (y=380..412): Wide neighborhood sidewalk (`vỉa hè`)
 *  - Row 2 (y=412..444): Granite curb edge + storm drain inlets
 *  - Row 3 (y=444..476): Upper concrete street lane (parked curb vehicles)
 *  - Row 4 (y=476..508): Lower concrete street lane (westbound & eastbound traffic)
 *  - Row 5 (y=508..540): Opposite foreground curb framing the world
 */
export function buildGroundTilemap(rng: DeterministicRng): GroundTilePlacement[] {
  const tiles: GroundTilePlacement[] = [];

  for (let row = 0; row < TILE_ROWS; row++) {
    for (let col = 0; col < TILE_COLS; col++) {
      let tileId: TileId = "concrete_a";

      if (row === 0) {
        if (col === 20 || col === 21 || col === 22) {
          tileId = "concrete_b"; // Hẻm 18 side alley concrete transition
        } else if (col === 25 || col === 26) {
          tileId = "paver_accent"; // HCMUTE stone student entrance pathway
        } else if (col === 28 || col === 29) {
          tileId = "concrete_a"; // Campus bike/motorbike parking bay
        } else if (
          col === 1 ||
          col === 2 ||
          col === 5 ||
          col === 6 ||
          col === 9 ||
          col === 12 ||
          col === 13 ||
          col === 14 ||
          col === 17 ||
          col === 18
        ) {
          tileId = "doorway_threshold";
        } else if (rng.next() < 0.16) {
          tileId = "sidewalk_moss_crack";
        } else {
          tileId = rng.next() < 0.55 ? "sidewalk_wall_shadow" : "sidewalk_weathered";
        }
      } else if (row === 1) {
        if (col === 20 || col === 21 || col === 22) {
          tileId = "concrete_a";
        } else if (col === 25 || col === 26) {
          tileId = "paver_accent";
        } else if (col === 4 || col === 17 || col === 27) {
          tileId = "sidewalk_moss_crack";
        } else {
          tileId = rng.next() < 0.5 ? "sidewalk_clean" : "sidewalk_weathered";
        }
      } else if (row === 2) {
        if (col === 10 || col === 24) {
          tileId = "curb_drain_notch";
        } else if (col === 0 || col === 7 || col === 19 || col === 29) {
          tileId = "curb_moss";
        } else {
          tileId = "curb_normal";
        }
      } else if (row === 3) {
        if (col === 5 || col === 21) {
          tileId = "concrete_manhole";
        } else if (col === 10 || col === 24) {
          tileId = "concrete_drain_grate";
        } else if (col === 15 || col === 26) {
          tileId = "wet_puddle_concrete";
        } else if (col === 8 || col === 19) {
          tileId = "concrete_damp_stain";
        } else if (col === 18) {
          tileId = "concrete_oil_stain";
        } else if (col === 2 || col === 28) {
          tileId = "leaf_litter_concrete";
        } else {
          const pool: readonly TileId[] = [
            "concrete_a",
            "concrete_a",
            "concrete_b",
            "concrete_b",
            "concrete_a",
            "concrete_c",
          ];
          tileId = rng.pick(pool);
        }
      } else if (row === 4) {
        if (col === 4 || col === 13 || col === 22) {
          tileId = "alley_center_seam";
        } else if (col === 7 || col === 25) {
          tileId = "leaf_litter_concrete";
        } else if (col === 16) {
          tileId = "concrete_d";
        } else {
          const pool: readonly TileId[] = [
            "concrete_a",
            "concrete_a",
            "concrete_b",
            "concrete_b",
            "concrete_a",
            "concrete_a",
            "concrete_c",
          ];
          tileId = rng.pick(pool);
        }
      } else {
        if (col === 3 || col === 14 || col === 23) {
          tileId = "fg_curb_cracked";
        } else if (col === 6 || col === 18 || col === 27) {
          tileId = "fg_curb_moss";
        } else {
          tileId = "fg_curb_normal";
        }
      }

      tiles.push({
        col,
        row,
        x: col * TILE_SIZE,
        y: GROUND_START_Y + row * TILE_SIZE,
        tileId,
      });
    }
  }

  return tiles;
}
