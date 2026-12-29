import { z } from "zod";
import manifest from "../../scripts/hd-pixel-art/hd-manifest.json";

export const HD_WORLD_WIDTH = 2688;
export const HD_WORLD_HEIGHT = 810;
export const HD_BUILDING_LINE_Y = 562;
export const HD_SIDEWALK_MAX_Y = 660;
export const HD_CURB_TOP_Y = 660;
export const HD_ROADWAY_MIN_Y = 682;

export const HdSheetIdSchema = z.enum([
  "hdSkyline",
  "hdCafeArch",
  "hdLeftArch",
  "hdRightArch",
  "hdProps",
  "hdCharacters",
  "hdWardrobe",
  "hdGroundFg",
]);
export type HdSheetId = z.infer<typeof HdSheetIdSchema>;

export interface HdSpriteAnimation {
  frames: number;
  frameDurationMs: number;
  frameStrideX: number;
  frameStrideY: number;
}

export interface HdFootprint {
  w: number;
  h: number;
  offsetX: number;
  offsetY: number;
}

export interface HdSpriteMetadata {
  id: string;
  sheet: HdSheetId;
  x: number;
  y: number;
  w: number;
  h: number;
  anchorX: number;
  anchorY: number;
  animation?: HdSpriteAnimation;
  footprint?: HdFootprint;
}

export interface HdSheetMeta {
  id: HdSheetId;
  url: string;
  fileName: string;
  width: number;
  height: number;
  bytes: number;
}

const HdSpriteMetaSchema = z.object({
  id: z.string().min(1),
  sheet: HdSheetIdSchema,
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  anchorX: z.number().int().min(0),
  anchorY: z.number().int().min(0),
  animation: z
    .object({
      frames: z.number().int().min(2),
      frameDurationMs: z.number().int().min(50),
      frameStrideX: z.number().int().min(0),
      frameStrideY: z.number().int().min(0),
    })
    .optional(),
  footprint: z
    .object({
      w: z.number().positive(),
      h: z.number().positive(),
      offsetX: z.number(),
      offsetY: z.number(),
    })
    .optional(),
});

const HdSheetMetaSchema = z.object({
  id: HdSheetIdSchema,
  url: z.string().min(1),
  fileName: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  bytes: z.number().int().positive(),
});

export const HD_ASSET_SHEETS = manifest.sheets as Record<HdSheetId, HdSheetMeta>;

export const HD_SPRITE_REGISTRY = manifest.sprites as Record<
  keyof typeof manifest.sprites,
  HdSpriteMetadata
>;

export type HdSpriteId = keyof typeof manifest.sprites;

export function getHdSpriteMeta(id: HdSpriteId): HdSpriteMetadata {
  return HD_SPRITE_REGISTRY[id];
}

export function getHdTotalAssetBytes(): number {
  return Object.values(HD_ASSET_SHEETS).reduce((sum, s) => sum + s.bytes, 0);
}

/**
 * Validates every HD sheet and sprite frame fits strictly within sheet bounds
 * and that sprite anchors stay inside sprite dimensions.
 */
export function validateHdAssetRegistry(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  for (const [key, sheet] of Object.entries(HD_ASSET_SHEETS)) {
    const parsed = HdSheetMetaSchema.safeParse(sheet);
    if (!parsed.success) {
      errors.push(`HD sheet "${key}" invalid: ${parsed.error.message}`);
    }
  }

  for (const [key, sprite] of Object.entries(HD_SPRITE_REGISTRY)) {
    const parsed = HdSpriteMetaSchema.safeParse(sprite);
    if (!parsed.success) {
      errors.push(`HD sprite "${key}" invalid: ${parsed.error.message}`);
      continue;
    }
    const sheet = HD_ASSET_SHEETS[sprite.sheet];
    const frames = sprite.animation?.frames ?? 1;
    const strideX = sprite.animation?.frameStrideX ?? 0;
    const strideY = sprite.animation?.frameStrideY ?? 0;
    const maxX = sprite.x + strideX * (frames - 1) + sprite.w;
    const maxY = sprite.y + strideY * (frames - 1) + sprite.h;

    if (maxX > sheet.width || maxY > sheet.height) {
      errors.push(
        `HD sprite "${key}" (${maxX}x${maxY}) exceeds sheet "${sprite.sheet}" (${sheet.width}x${sheet.height})`,
      );
    }
    if (sprite.anchorX > sprite.w || sprite.anchorY > sprite.h) {
      errors.push(
        `HD sprite "${key}" anchor (${sprite.anchorX},${sprite.anchorY}) exceeds dimensions (${sprite.w}x${sprite.h})`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}
