import { z } from "zod";

export const SheetIdSchema = z.enum([
  "ground",
  "architecture",
  "cafeProps",
  "vehicles",
  "characters",
  "details",
  "neighborhoodBuildings",
  "neighborhoodProps",
  "personalLandmarks",
  "livingActors",
  "animals",
]);
export type SheetId = z.infer<typeof SheetIdSchema>;

export const SpriteAnimationSchema = z.object({
  frames: z.number().int().min(2),
  frameDurationMs: z.number().int().min(50),
  frameStrideX: z.number().int().min(0).default(0),
  frameStrideY: z.number().int().min(0).default(0),
});
export type SpriteAnimation = z.infer<typeof SpriteAnimationSchema>;

export const FootprintSchema = z.object({
  w: z.number().positive(),
  h: z.number().positive(),
  offsetX: z.number().default(0),
  offsetY: z.number().default(0),
});
export type Footprint = z.infer<typeof FootprintSchema>;

export const SpriteMetadataSchema = z.object({
  id: z.string().min(1),
  sheet: SheetIdSchema,
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  anchorX: z.number().int().min(0),
  anchorY: z.number().int().min(0),
  animation: SpriteAnimationSchema.optional(),
  footprint: FootprintSchema.optional(),
  description: z.string().optional(),
});
export type SpriteMetadata = z.infer<typeof SpriteMetadataSchema>;

export const TileMetadataSchema = z.object({
  id: z.string().min(1),
  sheet: z.literal("ground"),
  col: z.number().int().min(0),
  row: z.number().int().min(0),
  size: z.literal(32),
});
export type TileMetadata = z.infer<typeof TileMetadataSchema>;

export const AssetSheetMetaSchema = z.object({
  id: SheetIdSchema,
  url: z.string().min(1),
  fileName: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  description: z.string(),
});
export type AssetSheetMeta = z.infer<typeof AssetSheetMetaSchema>;
