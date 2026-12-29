import fs from "node:fs";
import path from "node:path";
import { ASSET_SHEETS, validateAssetRegistry } from "../../src/assets/registry";
import type { SheetId } from "../../src/assets/types";
import { encodePng } from "./png-encoder";
import type { PixelBuffer } from "./canvas-buffer";
import { buildGroundTileset } from "./ground-tiles";
import { buildArchitectureSheet } from "./architecture-sheet";
import { buildCafePropsSheet } from "./cafe-props-sprites";
import { buildVehiclesSheet } from "./vehicles-sprites";
import { buildCharactersSheet } from "./characters-sprites";
import { buildDetailsSheet } from "./details-sprites";
import { buildNeighborhoodBuildingsSheet } from "./neighborhood-buildings-sheet";
import { buildNeighborhoodPropsSheet } from "./neighborhood-props-sheet";
import { buildPersonalLandmarksSheet } from "./personal-landmarks-sheet";
import { buildLivingActorsSheet } from "./living-actors-sheet";
import { buildAnimalsSheet } from "./animals-sheet";

const OUT_DIR = path.resolve(process.cwd(), "public/assets/alley-v1");

function main(): void {
  const validation = validateAssetRegistry();
  if (!validation.valid) {
    throw new Error(`Asset registry validation failed:\n${validation.errors.join("\n")}`);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const builders: Array<[SheetId, () => PixelBuffer]> = [
    ["ground", buildGroundTileset],
    ["architecture", buildArchitectureSheet],
    ["cafeProps", buildCafePropsSheet],
    ["vehicles", buildVehiclesSheet],
    ["characters", buildCharactersSheet],
    ["details", buildDetailsSheet],
    ["neighborhoodBuildings", buildNeighborhoodBuildingsSheet],
    ["neighborhoodProps", buildNeighborhoodPropsSheet],
    ["personalLandmarks", buildPersonalLandmarksSheet],
    ["livingActors", buildLivingActorsSheet],
    ["animals", buildAnimalsSheet],
  ];

  let totalBytes = 0;
  console.log("Building GitHem Vietnamese Alley V1 pixel asset pack...\n");

  for (const [sheetId, build] of builders) {
    const meta = ASSET_SHEETS[sheetId];
    const buffer = build();
    if (buffer.width !== meta.width || buffer.height !== meta.height) {
      throw new Error(
        `Sheet "${sheetId}" generated size ${buffer.width}x${buffer.height} does not match registry ${meta.width}x${meta.height}`,
      );
    }

    const png = encodePng(buffer.width, buffer.height, buffer.data);
    const outPath = path.join(OUT_DIR, meta.fileName);
    fs.writeFileSync(outPath, png);
    totalBytes += png.length;

    const kb = (png.length / 1024).toFixed(2);
    console.log(
      `  ✓ ${meta.fileName.padEnd(26)} ${buffer.width}x${buffer.height}px   ${png.length.toLocaleString().padStart(6)} bytes (${kb} KB)`,
    );
  }

  console.log(`\nTotal bundle size: ${totalBytes.toLocaleString()} bytes (${(totalBytes / 1024).toFixed(2)} KB)`);
}

main();
