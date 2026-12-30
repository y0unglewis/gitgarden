import {
  computeHeadlightTransform,
  computeVehicleShadowRect,
  vehicleLamps,
} from "./hd-vehicle";
import type { InteractiveSpot, LightingMode, OverheadWire } from "@/engine/scene-types";
import { computeDrawRect, type CameraState } from "@/renderer/camera";
import {
  renderHdGradeMap,
  renderHdLightingPass,
  renderHdLightMap,
  renderHdSky,
  renderHdStaticGroundLighting,
  renderHdViewportForegroundExtension,
  renderHdViewportSkyExtension,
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

export interface HdVisibleRange {
  minX: number;
  maxX: number;
}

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
  lightingMode: LightingMode = "day",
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

  if (
    entity.renderPass === "ySorted" &&
    (entity.category === "character" ||
      entity.category === "vehicle" ||
      entity.category === "animal" ||
      entity.spriteId === "hd_steel_table" ||
      entity.spriteId === "hd_banhmi_cart_open" ||
      entity.spriteId === "hd_banhmi_cart_closed") &&
    entity.spriteId !== "hd_bus_girl_phone" &&
    entity.spriteId !== "hd_bus_girl_read" &&
    entity.spriteId !== "hd_lifestyle_komorebi_reader"
  ) {
    const vehicleShadow =
      entity.category === "vehicle" ? computeVehicleShadowRect(entity, lightingMode) : null;
    if (vehicleShadow) {
      // Wheelbase-aligned 2-tier rounded directional pixel contact shadow
      ctx.fillStyle = lightingMode === "night" ? "rgba(14, 16, 32, 0.34)" : "rgba(38, 24, 42, 0.18)";
      ctx.fillRect(vehicleShadow.x + 2, vehicleShadow.y, Math.max(8, vehicleShadow.w - 4), vehicleShadow.h);
      ctx.fillRect(vehicleShadow.x, vehicleShadow.y + 1, vehicleShadow.w, Math.max(2, vehicleShadow.h - 2));
      ctx.fillStyle = lightingMode === "night" ? "rgba(10, 12, 24, 0.42)" : "rgba(30, 20, 36, 0.30)";
      ctx.fillRect(vehicleShadow.coreX, vehicleShadow.coreY, vehicleShadow.coreW, vehicleShadow.coreH);
    } else {
      const sw = Math.max(20, Math.round(meta.w * 0.72));
      const dirShift =
        lightingMode === "dawn" ? -4 : lightingMode === "dusk" ? 5 : lightingMode === "day" ? 2 : 0;
      const scx = Math.round(entity.x + dirShift - sw / 2);
      // 2-tier rounded directional pixel contact shadow
      ctx.fillStyle = lightingMode === "night" ? "rgba(16, 18, 36, 0.32)" : "rgba(38, 24, 42, 0.16)";
      ctx.fillRect(scx, Math.round(entity.y - 3), sw, 6);
      ctx.fillStyle = lightingMode === "night" ? "rgba(12, 14, 28, 0.36)" : "rgba(34, 22, 40, 0.24)";
      ctx.fillRect(scx + 3, Math.round(entity.y - 2), Math.max(12, sw - 6), 4);
    }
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

export function drawVehicleLamps(
  ctx: CanvasRenderingContext2D,
  entity: { spriteId: string; x: number; y: number; flipX?: boolean },
  atlas: LoadedHdAtlas,
  lightingMode: LightingMode,
): void {
  if (lightingMode !== "dusk" && lightingMode !== "night") return;
  const lamps = vehicleLamps(entity);
  const sheet = atlas.sheets.hdGroundFg;
  if (!lamps || !sheet) return;
  const cone = getHdSpriteMeta("hd_headlight_cone");
  const transform = computeHeadlightTransform(entity, cone.anchorX, cone.anchorY);
  if (!transform) return;
  const night = lightingMode === "night";

  // Batch all additive screen passes (headlight cone, subtle road sheen, tail halo) in one state block
  ctx.save();
  ctx.globalCompositeOperation = "screen";

  ctx.globalAlpha = night ? 0.24 : 0.13;
  ctx.fillStyle = "#f2c879";
  const sheenW = entity.spriteId.startsWith("hd_city_bus_") ? 64 : 46;
  const sheenStartX =
    lamps.forward === 1 ? lamps.head.x + 6 : lamps.head.x - 6 - sheenW;
  ctx.fillRect(Math.round(sheenStartX), Math.round(entity.y - 1), sheenW, 3);

  ctx.globalAlpha = night ? 0.42 : 0.24;
  ctx.fillStyle = "#e84c3d";
  ctx.fillRect(lamps.tail.x - 3, lamps.tail.y - 2, 7, 5);

  // Headlight cone strictly pinned to headlight lens; cone art points west with apex at anchor.
  ctx.globalAlpha = night ? 0.58 : 0.34;
  ctx.translate(transform.tx, transform.ty);
  ctx.scale(transform.scaleX, 1);
  ctx.drawImage(
    sheet,
    cone.x,
    cone.y,
    cone.w,
    cone.h,
    transform.drawX,
    transform.drawY,
    cone.w,
    cone.h,
  );
  ctx.restore();

  // Attached crisp 3x3 red tail lamp core
  ctx.globalAlpha = night ? 0.88 : 0.64;
  ctx.fillStyle = "#e84c3d";
  ctx.fillRect(lamps.tail.x - 1, lamps.tail.y - 1, 3, 3);
  ctx.globalAlpha = 1;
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
  const busBayMeta = getHdSpriteMeta("hd_bus_bay_marking");

  if (!groundSheet) {
    ctx.fillStyle = "#c9a89d";
    ctx.fillRect(0, HD_BUILDING_LINE_Y, HD_WORLD_WIDTH, HD_CURB_TOP_Y - HD_BUILDING_LINE_Y);
    ctx.fillStyle = "#686672";
    ctx.fillRect(0, HD_ROADWAY_MIN_Y, HD_WORLD_WIDTH, HD_WORLD_HEIGHT - HD_ROADWAY_MIN_Y);
    return;
  }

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

  // Painted yellow Saigon curbside bus-stop bay marking near HCMUTE bus shelter
  ctx.drawImage(
    groundSheet,
    busBayMeta.x,
    busBayMeta.y,
    busBayMeta.w,
    busBayMeta.h,
    2308,
    HD_ROADWAY_MIN_Y + 2,
    busBayMeta.w,
    busBayMeta.h,
  );

  for (const gx of [210, 610, 910, 1280, 1620, 1980, 2290, 2600]) {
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

  // Subtle low Saigon plaster perimeter wall behind gaps (exposes skyline greenery above)
  ctx.fillStyle = "#b8a694";
  ctx.fillRect(0, 506, HD_WORLD_WIDTH, HD_BUILDING_LINE_Y - 506);
  ctx.fillStyle = "#8a7a6c";
  ctx.fillRect(0, 504, HD_WORLD_WIDTH, 5);
  ctx.fillStyle = "#9c8b7a";
  ctx.fillRect(0, 540, HD_WORLD_WIDTH, HD_BUILDING_LINE_Y - 540);
  // Subtle recessed pillar bands for visual texture
  ctx.fillStyle = "#a29180";
  for (let px = 0; px < HD_WORLD_WIDTH; px += 120) {
    ctx.fillRect(px, 509, 10, HD_BUILDING_LINE_Y - 509);
  }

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
const FG_TOP_Y = 650;
const FG_HEIGHT = HD_WORLD_HEIGHT - FG_TOP_Y;

/**
 * Offscreen 2688x810 layer cache with horizontal viewport culling for the Phase 2.1B HD neighborhood.
 */
export class HdWorldRenderCache {
  public readonly staticCanvas: HTMLCanvasElement;
  public readonly frameCanvas: HTMLCanvasElement;
  public readonly lightMapCanvas: HTMLCanvasElement;
  public readonly gradeCanvas: HTMLCanvasElement;
  public readonly wiresCanvas: HTMLCanvasElement;
  public readonly foregroundCanvas: HTMLCanvasElement;
  private readonly staticCtx: CanvasRenderingContext2D;
  private readonly frameCtx: CanvasRenderingContext2D;
  private readonly lightMapCtx: CanvasRenderingContext2D;
  private readonly gradeCtx: CanvasRenderingContext2D;
  private readonly wiresCtx: CanvasRenderingContext2D;
  private readonly foregroundCtx: CanvasRenderingContext2D;
  private readonly fgMaskCanvas: HTMLCanvasElement;
  private readonly fgMaskCtx: CanvasRenderingContext2D;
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

    this.gradeCanvas = document.createElement("canvas");
    this.gradeCanvas.width = HD_WORLD_WIDTH;
    this.gradeCanvas.height = HD_WORLD_HEIGHT;
    this.gradeCtx = this.gradeCanvas.getContext("2d")!;

    this.wiresCanvas = document.createElement("canvas");
    this.wiresCanvas.width = HD_WORLD_WIDTH;
    this.wiresCanvas.height = WIRES_HEIGHT;
    this.wiresCtx = this.wiresCanvas.getContext("2d")!;

    this.foregroundCanvas = document.createElement("canvas");
    this.foregroundCanvas.width = HD_WORLD_WIDTH;
    this.foregroundCanvas.height = FG_HEIGHT;
    this.foregroundCtx = this.foregroundCanvas.getContext("2d")!;

    this.fgMaskCanvas = document.createElement("canvas");
    this.fgMaskCanvas.width = HD_WORLD_WIDTH;
    this.fgMaskCanvas.height = FG_HEIGHT;
    this.fgMaskCtx = this.fgMaskCanvas.getContext("2d")!;
  }

  private rebuildForegroundCache(scene: HdSceneModel, atlas: LoadedHdAtlas): void {
    const fctx = this.foregroundCtx;
    const mctx = this.fgMaskCtx;
    fctx.imageSmoothingEnabled = false;
    mctx.imageSmoothingEnabled = false;
    fctx.clearRect(0, 0, HD_WORLD_WIDTH, FG_HEIGHT);
    mctx.clearRect(0, 0, HD_WORLD_WIDTH, FG_HEIGHT);

    // Draw ungraded foreground railing and corner foliage into mask canvas first
    const groundSheet = atlas.sheets.hdGroundFg;
    if (groundSheet) {
      const railMeta = getHdSpriteMeta("hd_fg_railing");
      for (let rx = 0; rx < HD_WORLD_WIDTH; rx += railMeta.w) {
        mctx.drawImage(
          groundSheet,
          railMeta.x,
          railMeta.y,
          railMeta.w,
          railMeta.h,
          rx,
          HD_WORLD_HEIGHT + 16 - railMeta.h - FG_TOP_Y,
          railMeta.w,
          railMeta.h,
        );
      }
    }
    mctx.save();
    mctx.translate(0, -FG_TOP_Y);
    for (const entity of this.foregroundEntities) {
      drawHdSprite(mctx, entity, atlas, 0, true, scene.lightingMode);
    }
    mctx.restore();

    fctx.drawImage(this.fgMaskCanvas, 0, 0);
    if (scene.lightingMode !== "day") {
      // Grade foreground silhouettes once per lighting change while preserving exact transparency
      fctx.save();
      fctx.globalCompositeOperation = "multiply";
      fctx.drawImage(
        this.gradeCanvas,
        0,
        FG_TOP_Y,
        HD_WORLD_WIDTH,
        FG_HEIGHT,
        0,
        0,
        HD_WORLD_WIDTH,
        FG_HEIGHT,
      );
      fctx.globalCompositeOperation = "destination-in";
      fctx.drawImage(this.fgMaskCanvas, 0, 0);
      fctx.restore();
    }
  }

  public renderFrame(
    scene: HdSceneModel,
    atlas: LoadedHdAtlas,
    elapsedMs: number,
    reducedMotion: boolean,
    dynamicEntities: readonly HdSceneEntity[] = [],
    visibleRange?: HdVisibleRange,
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
      renderHdGradeMap(this.gradeCtx, scene.lightingMode);
      this.rebuildForegroundCache(scene, atlas);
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

    const clipMin = visibleRange ? Math.max(0, Math.floor(visibleRange.minX) - 64) : 0;
    const clipMax = visibleRange
      ? Math.min(HD_WORLD_WIDTH, Math.ceil(visibleRange.maxX) + 64)
      : HD_WORLD_WIDTH;
    const clipW = Math.max(1, clipMax - clipMin);
    const cullMin = clipMin - 180;
    const cullMax = clipMax + 180;

    const ctx = this.frameCtx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.beginPath();
    ctx.rect(clipMin, 0, clipW, HD_WORLD_HEIGHT);
    ctx.clip();

    ctx.drawImage(this.staticCanvas, clipMin, 0, clipW, HD_WORLD_HEIGHT, clipMin, 0, clipW, HD_WORLD_HEIGHT);

    const visibleStatic = this.staticYSorted.filter((e) => e.x >= cullMin && e.x <= cullMax);
    const visibleDynamic = dynamicEntities.filter(
      (e) => e.renderPass === "ySorted" && e.x >= cullMin && e.x <= cullMax,
    );
    const ySorted = sortHdEntities([...visibleStatic, ...visibleDynamic]);
    for (const entity of ySorted) {
      drawHdSprite(ctx, entity, atlas, elapsedMs, reducedMotion, scene.lightingMode);
    }

    ctx.drawImage(this.wiresCanvas, clipMin, 0, clipW, WIRES_HEIGHT, clipMin, WIRES_TOP_Y, clipW, WIRES_HEIGHT);
    for (const entity of scene.entities) {
      if (entity.renderPass === "overhead" && entity.x >= cullMin && entity.x <= cullMax) {
        drawHdSprite(ctx, entity, atlas, elapsedMs, reducedMotion, scene.lightingMode);
      }
    }
    for (const entity of dynamicEntities) {
      if (entity.renderPass === "overhead" && entity.x >= cullMin && entity.x <= cullMax) {
        drawHdSprite(ctx, entity, atlas, elapsedMs, reducedMotion, scene.lightingMode);
      }
    }

    renderHdLightingPass(
      ctx,
      scene,
      elapsedMs,
      reducedMotion,
      this.lightMapCanvas,
      this.gradeCanvas,
      clipMin,
      clipW,
    );

    if (scene.lightingMode === "dusk" || scene.lightingMode === "night") {
      for (const entity of visibleDynamic) {
        if (entity.category === "vehicle") {
          drawVehicleLamps(ctx, entity, atlas, scene.lightingMode);
        }
      }
    }

    // Composite only the 3 occupied foreground sub-rects (railing + left/right corner foliage)
    // AFTER vehicle lamps so beams never bleed over foreground art without blitting empty pixels.
    // TODO(M2.2.4): Replace fixed foreground sub-rectangles with asset-derived bounds from hd-manifest.json.
    const railSrcY = 770 - FG_TOP_Y;
    const railH = HD_WORLD_HEIGHT - 770;
    ctx.drawImage(this.foregroundCanvas, clipMin, railSrcY, clipW, railH, clipMin, 770, clipW, railH);
    if (clipMin < 200) {
      const lw = Math.min(200, clipMax) - clipMin;
      if (lw > 0) {
        ctx.drawImage(this.foregroundCanvas, clipMin, 0, lw, railSrcY, clipMin, FG_TOP_Y, lw, railSrcY);
      }
    }
    if (clipMax > 2480) {
      const rx0 = Math.max(2480, clipMin);
      const rw = clipMax - rx0;
      if (rw > 0) {
        ctx.drawImage(this.foregroundCanvas, rx0, 0, rw, railSrcY, rx0, FG_TOP_Y, rw, railSrcY);
      }
    }
    ctx.restore();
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
  hoveredSpot?: InteractiveSpot | null,
  atlas?: LoadedHdAtlas | null,
): void {
  viewportCtx.save();
  viewportCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  viewportCtx.imageSmoothingEnabled = false;

  const rect = computeDrawRect(camera, viewportW, viewportH, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);

  // Seamless atmospheric sky extension above rect.y (zero flat letterbox bars)
  renderHdViewportSkyExtension(viewportCtx, viewportW, Math.max(0, Math.ceil(rect.y)), lightingMode);

  // Side fill fallback for ultrawide viewports if ever narrower than viewportW
  if (rect.x > 0 || rect.x + rect.width < viewportW) {
    viewportCtx.fillStyle =
      lightingMode === "night"
        ? "#141d38"
        : lightingMode === "dusk"
          ? "#296991"
          : lightingMode === "dawn"
            ? "#4b6b96"
            : "#5d9ec4";
    if (rect.x > 0) viewportCtx.fillRect(0, rect.y, Math.ceil(rect.x), rect.height);
    if (rect.x + rect.width < viewportW) {
      viewportCtx.fillRect(
        Math.floor(rect.x + rect.width),
        rect.y,
        Math.ceil(viewportW - (rect.x + rect.width)),
        rect.height,
      );
    }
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

  // Seamless foreground road, guardrail & planter extension below rect.y + rect.height
  const bottomStart = Math.floor(rect.y + rect.height);
  if (bottomStart < viewportH) {
    renderHdViewportForegroundExtension(
      viewportCtx,
      viewportW,
      bottomStart,
      viewportH - bottomStart,
      lightingMode,
      atlas,
    );
  }

  if (hoveredSpot) {
    const sx = Math.round(rect.x + hoveredSpot.x * camera.zoom);
    const sy = Math.round(rect.y + hoveredSpot.y * camera.zoom);
    const sw = Math.round(hoveredSpot.width * camera.zoom);
    const sh = Math.round(hoveredSpot.height * camera.zoom);
    viewportCtx.strokeStyle = "#ffe6a6";
    viewportCtx.lineWidth = 2;
    viewportCtx.strokeRect(sx, sy, sw, sh);
  }
  viewportCtx.restore();
}

export type { HdSpriteId };
