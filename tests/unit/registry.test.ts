import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ASSET_SHEETS,
  SPRITE_REGISTRY,
  validateAssetRegistry,
} from "@/assets/registry";

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const signature = buf.subarray(0, 8);
  expect(signature.equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

describe("Asset registry & generated PNG verification", () => {
  it("validates every sheet, tile, and sprite metadata entry", () => {
    const result = validateAssetRegistry();
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it("matches actual PNG dimensions on disk for every registered sheet", () => {
    const dir = path.resolve(process.cwd(), "public/assets/alley-v1");
    for (const sheet of Object.values(ASSET_SHEETS)) {
      const filePath = path.join(dir, sheet.fileName);
      expect(fs.existsSync(filePath), `Missing sheet ${sheet.fileName}`).toBe(true);
      const dims = readPngDimensions(filePath);
      expect(dims.width).toBe(sheet.width);
      expect(dims.height).toBe(sheet.height);
    }
  });

  it("keeps anchors inside sprite bounds", () => {
    for (const sprite of Object.values(SPRITE_REGISTRY)) {
      expect(sprite.anchorX).toBeGreaterThanOrEqual(0);
      expect(sprite.anchorX).toBeLessThanOrEqual(sprite.w);
      expect(sprite.anchorY).toBeGreaterThanOrEqual(0);
      expect(sprite.anchorY).toBeLessThanOrEqual(sprite.h);
    }
  });
});
