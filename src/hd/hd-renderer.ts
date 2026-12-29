import type { LightingMode, OverheadWire } from "@/engine/scene-types";
import { computeDrawRect, type CameraState } from "@/renderer/camera";
import {
  renderHdLightingPass,
  renderHdLightMap,
  renderHdSky,
  renderHdStaticGroundLighting,
} from "./hd-lighting";
import type { LoadedHdAtlas } from "./hd-loader";
import {
  getHdSpriteMeta,
  HD_BUILDING_LINE_Y,
  HD_CURB_TOP_Y,
  HD_ROADWAY_MIN_Y,
  HD_WORLD_HEIGHT,
  HD_WORLD_WIDTH,
  type HdSheetId,
  type HdSpriteId,
} from "./hd-registry";
import { sortHdEntities, type HdSceneEntity, type HdSceneModel } from "./hd-scene";

function getFrame(entity: HdSceneEntity, elapsedMs: number, reducedMotion: boolean): number {
  const meta = getHdSpriteMeta(entity.spriteId);
  if (!meta.animation) return 0;
  if (entity.staticFrame !== undefined) return entity.staticFrame % meta.animation.frames;
  if (reducedMotion) return 0;
  const shifted = Math.max(0, elapsedMs + (entity.animOffsetMs ?? 0));
  return Math.floor(shifted / meta.animation.frameDurationMs) % meta.animation.frames;
}

function drawHdSprite(
  ctx: CanvasRenderingContext2D,
  entity: HdSceneEntity,
  atlas: LoadedHdAtlas,
  elapsedMs: number,
  reducedMotion: boolean,
): void {
  const meta = getHdSpriteMeta(entity.spriteId);
  const sheet = atlas.sheets[meta.sheet as HdSheetId];
  if (!sheet) {
    ctx.fillStyle = "rgba(180, 70, 44, 0.35)";
    ctx.fillRect(Math.round(entity.x - meta.anchorX), Math.round(entity.y - meta.anchorY), meta.w, meta.h);
    return;
  }

  const frame = getFrame(entity, elapsedMs, reducedMotion);
  const sx = meta.x + frame * (meta.animation?.frameStrideX ?? 0);
  const sy = meta.y + frame * (meta.animation?.frameStrideY ?? 0);
  const dx = Math.round(entity.x - meta.anchorX);
  const dy = Math.round(entity.y - meta.anchorY);

  // Subtle grounded contact shadow beneath standing props, characters, vehicles, and animals
  if (
    entity.renderPass === "ySorted" &&
    (entity.category === "character" ||
      entity.category === "vehicle" ||
      entity.category === "animal" ||
      entity.spriteId === "hd_steel_table" ||
      entity.spriteId === "hd_banhmi_cart_open" ||
      entity.spriteId === "hd_banhmi_cart_closed")
  ) {
    const sw = Math.max(20, Math.round(meta.w * 0.72));
    ctx.fillStyle = "rgba(38, 24, 42, 0.24)";
    ctx.fillRect(Math.round(entity.x - sw / 2), Math.round(entity.y - 3), sw, 6);
  }

  if (entity.flipX) {
    ctx.save();
    ctx.translate(dx + meta.w, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(sheet, sx, sy, meta.w, meta.h, 0, 0, meta.w, meta.h);
    ctx.restore();
  } else {
    ctx.drawImage(sheet, sx, sy, meta.w, meta.h, dx, dy, meta.w, meta.h);
  }
}

function drawHdWires(ctx: CanvasRenderingContext2D, wires: readonly OverheadWire[], isDark: boolean): void {
  for (const wire of wires) {
    ctx.fillStyle = isDark ? "#1a1826" : wire.color;
    const steps = Math.max(48, Math.abs(wire.x1 - wire.x0));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = Math.round(wire.x0 + (wire.x1 - wire.x0) * t);
      const py = Math.round(wire.y0 + (wire.y1 - wire.y0) * t + Math.sin(t * Math.PI) * wire.sag);
      ctx.fillRect(px, py, 1, wire.thickness);
    }
  }
}

function drawTiledGround(ctx: CanvasRenderingContext2D, atlas: LoadedHdAtlas): void {
  const groundSheet = atlas.sheets.hdGroundFg;
  const swMeta = getHdSpriteMeta("hd_sidewalk_tile");
  const curbMeta = getHdSpriteMeta("hd_curb_strip");
  const drainMeta = getHdSpriteMeta("hd_drain_grate");
  const roadMeta = getHdSpriteMeta("hd_road_tile");

  if (!groundSheet) {
    ctx.fillStyle = "#c9a89d";
    ctx.fillRect(0, HD_BUILDING_LINE_Y, HD_WORLD_WIDTH, HD_CURB_TOP_Y - HD_BUILDING_LINE_Y);
    ctx.fillStyle = "#686672";
    ctx.fillRect(0, HD_ROADWAY_MIN_Y, HD_WORLD_WIDTH, HD_WORLD_HEIGHT - HD_ROADWAY_MIN_Y);
    return;
  }

  // Seamless Saigon pink-ochre terrazzo sidewalk
  for (let x = 0; x < HD_WORLD_WIDTH; x += swMeta.w) {
    ctx.drawImage(
      groundSheet,
      swMeta.x,
      swMeta.y,
      swMeta.w,
      swMeta.h,
      x,
      HD_BUILDING_LINE_Y,
      swMeta.w,
      HD_CURB_TOP_Y - HD_BUILDING_LINE_Y,
    );
  }

  // Stone curb strip separating sidewalk and asphalt roadway
  for (let x = 0; x < HD_WORLD_WIDTH; x += curbMeta.w) {
    ctx.drawImage(
      groundSheet,
      curbMeta.x,
      curbMeta.y,
      curbMeta.w,
      curbMeta.h,
      x,
      HD_CURB_TOP_Y,
      curbMeta.w,
      curbMeta.h,
    );
  }

  // Weathered asphalt street with dashed white center divider
  for (let x = 0; x < HD_WORLD_WIDTH; x += roadMeta.w) {
    ctx.drawImage(
      groundSheet,
      roadMeta.x,
      roadMeta.y,
      roadMeta.w,
      roadMeta.h,
      x,
      HD_ROADWAY_MIN_Y,
      roadMeta.w,
      roadMeta.h,
    );
  }

  // Drainage grates tucked neatly into the curb gutter
  for (const gx of [210, 610, 1020, 1340]) {
    ctx.drawImage(
      groundSheet,
      drainMeta.x,
      drainMeta.y,
      drainMeta.w,
      drainMeta.h,
      Math.round(gx - drainMeta.anchorX),
      Math.round(HD_ROADWAY_MIN_Y - 2),
      drainMeta.w,
      drainMeta.h,
    );
  }
}

function drawStaticHdBase(
  ctx: CanvasRenderingContext2D,
  scene: HdSceneModel,
  atlas: LoadedHdAtlas,
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);

  renderHdSky(ctx, scene.lightingMode);

  for (const entity of scene.entities) {
    if (entity.renderPass === "background") {
      drawHdSprite(ctx, entity, atlas, 0, true);
    }
  }

  // Subtle shaded masonry alley backdrop behind gaps between townhouses (`y=462..562`)
  ctx.fillStyle = "#5c524c";
  ctx.fillRect(0, 462, HD_WORLD_WIDTH, HD_BUILDING_LINE_Y - 462);
  ctx.fillStyle = "#473f3b";
  ctx.fillRect(0, 496, HD_WORLD_WIDTH, 4);
  ctx.fillStyle = "#3f3834";
  ctx.fillRect(0, 540, HD_WORLD_WIDTH, HD_BUILDING_LINE_Y - 540);

  drawTiledGround(ctx, atlas);
  renderHdStaticGroundLighting(ctx, scene.lightingMode);

  for (const entity of scene.entities) {
    if (entity.renderPass === "architecture") {
      drawHdSprite(ctx, entity, atlas, 0, true);
    }
  }
}

const WIRES_TOP_Y = 260;
const WIRES_HEIGHT = 180;

/**
 * Offscreen 1440x810 layer cache for the experimental HD Cà Phê Hẻm prototype.
 * Caches static base, overhead wires, and local radial lightmap to eliminate per-frame gradient & pixel-loop overhead.
 */
export class HdWorldRenderCache {
  public readonly staticCanvas: HTMLCanvasElement;
  public readonly frameCanvas: HTMLCanvasElement;
  public readonly lightMapCanvas: HTMLCanvasElement;
  public readonly wiresCanvas: HTMLCanvasElement;
  private readonly staticCtx: CanvasRenderingContext2D;
  private readonly frameCtx: CanvasRenderingContext2D;
  private readonly lightMapCtx: CanvasRenderingContext2D;
  private readonly wiresCtx: CanvasRenderingContext2D;
  private staticKey = "";
  private wiresKey = "";
  private cachedSceneRef: HdSceneModel | null = null;
  private staticYSorted: HdSceneEntity[] = [];
  private foregroundEntities: HdSceneEntity[] = [];

  constructor() {
    this.staticCanvas = document.createElement("canvas");
    this.staticCanvas.width = HD_WORLD_WIDTH;
    this.staticCanvas.height = HD_WORLD_HEIGHT;
    this.staticCtx = this.staticCanvas.getContext("2d")!;

    this.frameCanvas = document.createElement("canvas");
    this.frameCanvas.width = HD_WORLD_WIDTH;
    this.frameCanvas.height = HD_WORLD_HEIGHT;
    this.frameCtx = this.frameCanvas.getContext("2d")!;

    this.lightMapCanvas = document.createElement("canvas");
    this.lightMapCanvas.width = HD_WORLD_WIDTH;
    this.lightMapCanvas.height = HD_WORLD_HEIGHT;
    this.lightMapCtx = this.lightMapCanvas.getContext("2d")!;

    this.wiresCanvas = document.createElement("canvas");
    this.wiresCanvas.width = HD_WORLD_WIDTH;
    this.wiresCanvas.height = WIRES_HEIGHT;
    this.wiresCtx = this.wiresCanvas.getContext("2d")!;
  }

  public renderFrame(
    scene: HdSceneModel,
    atlas: LoadedHdAtlas,
    elapsedMs: number,
    reducedMotion: boolean,
    dynamicEntities: readonly HdSceneEntity[] = [],
  ): void {
    if (this.cachedSceneRef !== scene) {
      this.staticYSorted = scene.entities.filter((e) => e.renderPass === "ySorted");
      this.foregroundEntities = scene.entities.filter((e) => e.renderPass === "foreground");
      this.cachedSceneRef = scene;
    }

    const key = `${scene.seed}|${scene.lightingMode}|${scene.cafeOpen ? "1" : "0"}|${atlas.missing.size}`;
    if (key !== this.staticKey) {
      drawStaticHdBase(this.staticCtx, scene, atlas);
      renderHdLightMap(this.lightMapCtx, scene);
      this.staticKey = key;
    }

    const isDark = scene.lightingMode === "night" || scene.lightingMode === "dusk";
    const wKey = `${scene.seed}|${isDark ? "1" : "0"}`;
    if (wKey !== this.wiresKey) {
      this.wiresCtx.clearRect(0, 0, HD_WORLD_WIDTH, WIRES_HEIGHT);
      this.wiresCtx.save();
      this.wiresCtx.translate(0, -WIRES_TOP_Y);
      drawHdWires(this.wiresCtx, scene.wires, isDark);
      this.wiresCtx.restore();
      this.wiresKey = wKey;
    }

    const ctx = this.frameCtx;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.staticCanvas, 0, 0);

    // Depth-sorted props, barista (behind single counter), seated customers, walkers, vehicles, animals
    const ySorted = sortHdEntities([...this.staticYSorted, ...dynamicEntities.filter((e) => e.renderPass === "ySorted")]);
    for (const entity of ySorted) {
      drawHdSprite(ctx, entity, atlas, elapsedMs, reducedMotion);
    }

    // Cached overhead wires & falling bougainvillea petals
    ctx.drawImage(this.wiresCanvas, 0, WIRES_TOP_Y);
    for (const entity of dynamicEntities) {
      if (entity.renderPass === "overhead") {
        drawHdSprite(ctx, entity, atlas, elapsedMs, reducedMotion);
      }
    }

    // Foreground tropical foliage corners
    for (const entity of this.foregroundEntities) {
      drawHdSprite(ctx, entity, atlas, elapsedMs, reducedMotion);
    }

    // Cached 4-period lighting pass (ambient + single lightmap screen blit)
    renderHdLightingPass(ctx, scene, elapsedMs, reducedMotion, this.lightMapCanvas);
  }
}

export function blitHdWorldToViewport(
  viewportCtx: CanvasRenderingContext2D,
  frameCanvas: HTMLCanvasElement,
  camera: CameraState,
  viewportW: number,
  viewportH: number,
  dpr: number,
  lightingMode: LightingMode,
): void {
  viewportCtx.save();
  viewportCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  viewportCtx.imageSmoothingEnabled = false;

  viewportCtx.fillStyle =
    lightingMode === "night"
      ? "#141d38"
      : lightingMode === "dusk"
        ? "#296991"
        : lightingMode === "dawn"
          ? "#4b6b96"
          : "#5d9ec4";
  viewportCtx.fillRect(0, 0, viewportW, viewportH);

  const rect = computeDrawRect(camera, viewportW, viewportH, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);
  if (rect.y + rect.height < viewportH) {
    viewportCtx.fillStyle =
      lightingMode === "night"
        ? "#1f2436"
        : lightingMode === "dusk"
          ? "#3b2c3a"
          : "#554c54";
    viewportCtx.fillRect(0, rect.y + rect.height, viewportW, viewportH - (rect.y + rect.height));
  }

  viewportCtx.drawImage(
    frameCanvas,
    0,
    0,
    HD_WORLD_WIDTH,
    HD_WORLD_HEIGHT,
    rect.x,
    rect.y,
    rect.width,
    rect.height,
  );
  viewportCtx.restore();
}

export type { HdSpriteId };
