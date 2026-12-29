import { getSpriteMeta, TILE_REGISTRY, type SheetId, type SpriteId } from "@/assets/registry";
import type { LoadedAssetAtlas } from "@/assets/loader";
import { sortSceneEntities } from "@/engine/depth-sort";
import type { AlleySceneModel, OverheadWire, SceneEntity } from "@/engine/scene-types";
import { SCENE_HEIGHT, SCENE_WIDTH } from "@/engine/tilemap";
import { computeDrawRect, type CameraState } from "./camera";
import { renderLightingPass, renderSky } from "./lighting";

export interface RenderOptions {
  elapsedMs?: number;
  reducedMotion?: boolean;
  dynamicEntities?: readonly SceneEntity[];
  onMissingAsset?: (key: string) => void;
}

export interface RenderStats {
  drawnTiles: number;
  drawnEntities: number;
  missingAssets: string[];
}

function getAnimationFrame(entity: SceneEntity, elapsedMs: number, reducedMotion: boolean): number {
  const meta = getSpriteMeta(entity.spriteId as SpriteId);
  if (!meta?.animation) return 0;
  if (entity.staticFrame !== undefined) return entity.staticFrame % meta.animation.frames;
  if (reducedMotion) return 0;
  const shifted = Math.max(0, elapsedMs + (entity.animOffsetMs ?? 0));
  return Math.floor(shifted / meta.animation.frameDurationMs) % meta.animation.frames;
}

function drawMissingFallback(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = "rgba(180, 70, 44, 0.35)";
  ctx.fillRect(x, y, Math.max(4, w), Math.max(4, h));
  ctx.strokeStyle = "rgba(255, 232, 200, 0.65)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, Math.max(3, w - 1), Math.max(3, h - 1));
}

function drawOverheadWires(ctx: CanvasRenderingContext2D, wires: readonly OverheadWire[], isNight: boolean): void {
  for (const wire of wires) {
    ctx.fillStyle = isNight ? "#121620" : wire.color;
    const steps = Math.max(24, Math.abs(wire.x1 - wire.x0));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = Math.round(wire.x0 + (wire.x1 - wire.x0) * t);
      const linearY = wire.y0 + (wire.y1 - wire.y0) * t;
      const sagOffset = Math.sin(t * Math.PI) * wire.sag;
      const py = Math.round(linearY + sagOffset);
      ctx.fillRect(px, py, 1, wire.thickness);
    }
  }
}

function drawSpriteEntity(
  ctx: CanvasRenderingContext2D,
  entity: SceneEntity,
  assets: LoadedAssetAtlas,
  elapsedMs: number,
  reducedMotion: boolean,
  missingAssets: string[],
  onMissingAsset?: (key: string) => void,
): void {
  const meta = getSpriteMeta(entity.spriteId as SpriteId);
  if (!meta) {
    missingAssets.push(entity.spriteId);
    onMissingAsset?.(entity.spriteId);
    drawMissingFallback(ctx, Math.round(entity.x - 6), Math.round(entity.y - 12), 12, 12);
    return;
  }

  const sheetImg = assets.sheets[meta.sheet as SheetId];
  if (!sheetImg) {
    const key = `${meta.sheet}:${entity.spriteId}`;
    missingAssets.push(key);
    onMissingAsset?.(key);
    drawMissingFallback(
      ctx,
      Math.round(entity.x - meta.anchorX),
      Math.round(entity.y - meta.anchorY),
      meta.w,
      meta.h,
    );
    return;
  }

  const frame = getAnimationFrame(entity, elapsedMs, reducedMotion);
  const strideX = meta.animation?.frameStrideX ?? 0;
  const strideY = meta.animation?.frameStrideY ?? 0;
  const sx = meta.x + frame * strideX;
  const sy = meta.y + frame * strideY;

  const drawX = Math.round(entity.x - meta.anchorX);
  const drawY = Math.round(entity.y - meta.anchorY);

  if (entity.flipX) {
    ctx.save();
    ctx.translate(drawX + meta.w, drawY);
    ctx.scale(-1, 1);
    ctx.drawImage(sheetImg, sx, sy, meta.w, meta.h, 0, 0, meta.w, meta.h);
    ctx.restore();
  } else {
    ctx.drawImage(sheetImg, sx, sy, meta.w, meta.h, drawX, drawY, meta.w, meta.h);
  }
}

function drawStaticBaseLayers(
  ctx: CanvasRenderingContext2D,
  scene: AlleySceneModel,
  assets: LoadedAssetAtlas,
  missingAssets: string[],
  onMissingAsset?: (key: string) => void,
): number {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  // Layer 1: Background sky + tiled two-plane distant Saigon skyline
  renderSky(ctx, scene.lightingMode);
  const archImg = assets.sheets.architecture;
  const skylineMeta = getSpriteMeta("skyline_distant");
  if (archImg) {
    for (let x = 0; x < SCENE_WIDTH; x += skylineMeta.w) {
      ctx.drawImage(
        archImg,
        skylineMeta.x,
        skylineMeta.y,
        skylineMeta.w,
        skylineMeta.h,
        x,
        158,
        skylineMeta.w,
        skylineMeta.h,
      );
    }
  }

  // Layer 2: Seamless 30x6 ground tilemap (`32x32` base tiles)
  const groundImg = assets.sheets.ground;
  let drawnTiles = 0;
  for (const tile of scene.tiles) {
    const meta = TILE_REGISTRY[tile.tileId];
    if (!meta || !groundImg) {
      missingAssets.push(`ground:${tile.tileId}`);
      onMissingAsset?.(`ground:${tile.tileId}`);
      ctx.fillStyle = tile.row < 2 ? "#b6957c" : "#8a8075";
      ctx.fillRect(tile.x, tile.y, 32, 32);
      continue;
    }
    ctx.drawImage(
      groundImg,
      meta.col * meta.size,
      meta.row * meta.size,
      meta.size,
      meta.size,
      tile.x,
      tile.y,
      meta.size,
      meta.size,
    );
    drawnTiles++;
  }

  // Ambient building-base contact shadow across sidewalk
  ctx.fillStyle = "rgba(28, 22, 30, 0.24)";
  ctx.fillRect(0, 348, SCENE_WIDTH, 3);
  ctx.fillStyle = "rgba(28, 22, 30, 0.12)";
  ctx.fillRect(0, 351, SCENE_WIDTH, 4);

  // Layer 3: Static architecture (non-animated, non-night-emissive, respecting dayOnly)
  for (const entity of scene.entities) {
    if (entity.nightOnly || entity.renderPass !== "architecture") continue;
    if (entity.dayOnly && scene.lightingMode !== "day") continue;
    const meta = getSpriteMeta(entity.spriteId as SpriteId);
    if (meta?.animation && entity.staticFrame === undefined) continue;
    drawSpriteEntity(ctx, entity, assets, 0, true, missingAssets, onMissingAsset);
  }

  return drawnTiles;
}

/**
 * Pure Canvas 2D renderer for any AlleySceneModel (logical 960x540).
 * Always enforces `imageSmoothingEnabled = false` for sharp pixel-art edges.
 */
export function renderAlleyScene(
  ctx: CanvasRenderingContext2D,
  scene: AlleySceneModel,
  assets: LoadedAssetAtlas,
  options: RenderOptions = {},
): RenderStats {
  const elapsedMs = options.elapsedMs ?? 0;
  const reducedMotion = options.reducedMotion ?? false;
  const missingAssets: string[] = [];

  const drawnTiles = drawStaticBaseLayers(ctx, scene, assets, missingAssets, options.onMissingAsset);
  let drawnEntities = 0;

  const nightEmissives: SceneEntity[] = [];
  for (const entity of scene.entities) {
    if (entity.nightOnly) {
      if (scene.lightingMode === "night") {
        nightEmissives.push(entity);
      }
      continue;
    }
    if (entity.dayOnly && scene.lightingMode !== "day") continue;
    if (entity.renderPass === "architecture") {
      const meta = getSpriteMeta(entity.spriteId as SpriteId);
      if (meta?.animation && entity.staticFrame === undefined) {
        drawSpriteEntity(ctx, entity, assets, elapsedMs, reducedMotion, missingAssets, options.onMissingAsset);
      }
      drawnEntities++;
    }
  }

  // Layer 4: Depth-sorted props, vehicles, details, characters, simulated NPCs/animals, and FX
  const ySortedEntities =
    options.dynamicEntities && options.dynamicEntities.length > 0
      ? sortSceneEntities([
          ...scene.entities.filter((e) => e.renderPass === "ySorted"),
          ...options.dynamicEntities.filter((e) => e.renderPass === "ySorted"),
        ])
      : scene.entities.filter((e) => e.renderPass === "ySorted");

  for (const entity of ySortedEntities) {
    drawSpriteEntity(ctx, entity, assets, elapsedMs, reducedMotion, missingAssets, options.onMissingAsset);
    drawnEntities++;
  }

  // Layer 5: Overhead awning valance, hanging bulb/lantern, garlands, wires, birds, and falling leaves
  for (const entity of scene.entities) {
    if (entity.renderPass !== "overhead") continue;
    drawSpriteEntity(ctx, entity, assets, elapsedMs, reducedMotion, missingAssets, options.onMissingAsset);
    drawnEntities++;
  }
  drawOverheadWires(ctx, scene.wires, scene.lightingMode === "night");
  if (options.dynamicEntities) {
    for (const entity of options.dynamicEntities) {
      if (entity.renderPass !== "overhead") continue;
      drawSpriteEntity(ctx, entity, assets, elapsedMs, reducedMotion, missingAssets, options.onMissingAsset);
      drawnEntities++;
    }
  }

  // Layer 6: Atmospheric Day / Night lighting pass
  renderLightingPass(ctx, scene, elapsedMs, reducedMotion);

  // Paint crisp emissive lit windows & Residence 17 study room ON TOP of nocturnal multiply grade
  if (scene.lightingMode === "night") {
    for (const entity of nightEmissives) {
      drawSpriteEntity(ctx, entity, assets, elapsedMs, reducedMotion, missingAssets, options.onMissingAsset);
      drawnEntities++;
    }
    if (scene.room17Lit) {
      const room = scene.entities.find((e) => e.id === "arch_res17_room");
      if (room) {
        drawSpriteEntity(ctx, room, assets, elapsedMs, reducedMotion, missingAssets, options.onMissingAsset);
      }
    }
  }

  return { drawnTiles, drawnEntities, missingAssets };
}

/**
 * Offscreen layer cache avoiding unnecessary redraws of static sky/ground/buildings
 * and allowing instant zero-cost camera pan/zoom blits.
 */
export class WorldRenderCache {
  public readonly staticCanvas: HTMLCanvasElement;
  public readonly frameCanvas: HTMLCanvasElement;
  private readonly staticCtx: CanvasRenderingContext2D;
  private readonly frameCtx: CanvasRenderingContext2D;
  private staticKey = "";

  constructor() {
    this.staticCanvas = document.createElement("canvas");
    this.staticCanvas.width = SCENE_WIDTH;
    this.staticCanvas.height = SCENE_HEIGHT;
    this.staticCtx = this.staticCanvas.getContext("2d")!;

    this.frameCanvas = document.createElement("canvas");
    this.frameCanvas.width = SCENE_WIDTH;
    this.frameCanvas.height = SCENE_HEIGHT;
    this.frameCtx = this.frameCanvas.getContext("2d")!;
  }

  public renderFrame(
    scene: AlleySceneModel,
    assets: LoadedAssetAtlas,
    elapsedMs: number,
    reducedMotion: boolean,
    dynamicEntities?: readonly SceneEntity[],
  ): void {
    const key = `${scene.seed}|${scene.lightingMode}|${scene.cafeOpen ? "1" : "0"}|${scene.room17Lit ? "1" : "0"}|${assets.missing.size}`;
    const missingAssets: string[] = [];

    if (key !== this.staticKey) {
      drawStaticBaseLayers(this.staticCtx, scene, assets, missingAssets);
      this.staticKey = key;
    }

    const ctx = this.frameCtx;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    ctx.drawImage(this.staticCanvas, 0, 0);

    const nightEmissives: SceneEntity[] = [];
    for (const entity of scene.entities) {
      if (entity.nightOnly) {
        if (scene.lightingMode === "night") {
          nightEmissives.push(entity);
        }
        continue;
      }
      if (entity.dayOnly && scene.lightingMode !== "day") continue;
      if (entity.renderPass === "architecture") {
        const meta = getSpriteMeta(entity.spriteId as SpriteId);
        if (meta?.animation && entity.staticFrame === undefined) {
          drawSpriteEntity(ctx, entity, assets, elapsedMs, reducedMotion, missingAssets);
        }
      }
    }

    const ySortedEntities =
      dynamicEntities && dynamicEntities.length > 0
        ? sortSceneEntities([
            ...scene.entities.filter((e) => e.renderPass === "ySorted"),
            ...dynamicEntities.filter((e) => e.renderPass === "ySorted"),
          ])
        : scene.entities.filter((e) => e.renderPass === "ySorted");

    for (const entity of ySortedEntities) {
      drawSpriteEntity(ctx, entity, assets, elapsedMs, reducedMotion, missingAssets);
    }

    for (const entity of scene.entities) {
      if (entity.renderPass !== "overhead") continue;
      drawSpriteEntity(ctx, entity, assets, elapsedMs, reducedMotion, missingAssets);
    }
    drawOverheadWires(ctx, scene.wires, scene.lightingMode === "night");
    if (dynamicEntities) {
      for (const entity of dynamicEntities) {
        if (entity.renderPass !== "overhead") continue;
        drawSpriteEntity(ctx, entity, assets, elapsedMs, reducedMotion, missingAssets);
      }
    }

    renderLightingPass(ctx, scene, elapsedMs, reducedMotion);

    if (scene.lightingMode === "night") {
      for (const entity of nightEmissives) {
        drawSpriteEntity(ctx, entity, assets, elapsedMs, reducedMotion, missingAssets);
      }
      // Keep Residence No. 17 lit study room crisp above nocturnal multiply grade
      if (scene.room17Lit) {
        const room = scene.entities.find((e) => e.id === "arch_res17_room");
        if (room) {
          drawSpriteEntity(ctx, room, assets, elapsedMs, reducedMotion, missingAssets);
        }
      }
    }
  }
}

/**
 * Crisp DPR-aware camera blit from the cached 960x540 world canvas onto the full-viewport canvas.
 */
export function blitWorldToViewport(
  viewportCtx: CanvasRenderingContext2D,
  frameCanvas: HTMLCanvasElement,
  camera: CameraState,
  viewportW: number,
  viewportH: number,
  dpr: number,
  lightingMode: "day" | "night",
  hoveredSpot?: { x: number; y: number; width: number; height: number } | null,
): void {
  viewportCtx.save();
  viewportCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  viewportCtx.imageSmoothingEnabled = false;

  viewportCtx.fillStyle = lightingMode === "night" ? "#161d2e" : "#8cb4c9";
  viewportCtx.fillRect(0, 0, viewportW, viewportH);

  const rect = computeDrawRect(camera, viewportW, viewportH, SCENE_WIDTH, SCENE_HEIGHT);
  if (rect.y + rect.height < viewportH) {
    viewportCtx.fillStyle = lightingMode === "night" ? "#212530" : "#705d4e";
    viewportCtx.fillRect(0, rect.y + rect.height, viewportW, viewportH - (rect.y + rect.height));
  }

  viewportCtx.drawImage(
    frameCanvas,
    0,
    0,
    SCENE_WIDTH,
    SCENE_HEIGHT,
    rect.x,
    rect.y,
    rect.width,
    rect.height,
  );

  // Crisp subtle pixel-style highlight ring when hovering interactive noticeboard
  if (hoveredSpot) {
    const sx = Math.round(rect.x + hoveredSpot.x * camera.zoom);
    const sy = Math.round(rect.y + hoveredSpot.y * camera.zoom);
    const sw = Math.round(hoveredSpot.width * camera.zoom);
    const sh = Math.round(hoveredSpot.height * camera.zoom);
    viewportCtx.strokeStyle = lightingMode === "night" ? "#ffd98a" : "#f7e8c8";
    viewportCtx.lineWidth = 2;
    viewportCtx.strokeRect(sx - 2, sy - 2, sw + 4, sh + 4);
  }
  viewportCtx.restore();
}
