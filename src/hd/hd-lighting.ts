import type { LightingMode } from "@/engine/scene-types";
import type { LoadedHdAtlas } from "./hd-loader";
import { getHdSpriteMeta, HD_BUILDING_LINE_Y, HD_WORLD_HEIGHT, HD_WORLD_WIDTH } from "./hd-registry";
import type { HdLightSource, HdSceneModel } from "./hd-scene";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function drawAnimeCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  topColor: string,
  midColor: string,
  shadowColor: string,
): void {
  // Smooth stepped pixel-art cumulus puffs matching anime skyline scale
  const h = 4;
  ctx.fillStyle = shadowColor;
  ctx.fillRect(x + 6, y + 6, w - 12, h + 2);
  ctx.fillRect(x + 12, y + 10, w - 24, 3);
  ctx.fillStyle = midColor;
  ctx.fillRect(x, y + 2, w, 6);
  ctx.fillRect(x + 10, y - 4, w - 20, 6);
  ctx.fillRect(x + 22, y - 10, Math.max(24, w - 48), 6);
  ctx.fillRect(x + 38, y - 15, Math.max(16, w - 88), 5);
  ctx.fillRect(x + Math.round(w * 0.56), y - 12, Math.max(14, Math.round(w * 0.2)), 6);
  ctx.fillStyle = topColor;
  ctx.fillRect(x + 14, y - 4, Math.max(14, w - 34), 3);
  ctx.fillRect(x + 26, y - 10, Math.max(18, w - 62), 3);
  ctx.fillRect(x + 42, y - 15, Math.max(12, w - 98), 3);
}

function drawDistantCitySilhouette(ctx: CanvasRenderingContext2D, mode: LightingMode): void {
  const farColor =
    mode === "night"
      ? "#1d2c52"
      : mode === "dusk"
        ? "#6b547c"
        : mode === "dawn"
          ? "#a393a8"
          : "#9bc1d1";
  const midColor =
    mode === "night"
      ? "#162242"
      : mode === "dusk"
        ? "#52416a"
        : mode === "dawn"
          ? "#8c7f99"
          : "#84adc1";

  // Far hazy high-rise silhouette blocks (adds atmospheric depth behind painted skyline)
  ctx.fillStyle = farColor;
  const farTowers: ReadonlyArray<[number, number, number]> = [
    [60, 290, 96], [210, 326, 74], [380, 268, 86], [560, 312, 110],
    [760, 286, 84], [940, 250, 98], [1160, 304, 108], [1360, 272, 92],
    [1580, 298, 102], [1810, 262, 88], [2020, 308, 112], [2240, 278, 96],
    [2450, 296, 116],
  ];
  for (const [x, topY, w] of farTowers) {
    ctx.fillRect(x, topY, w, 514 - topY);
    if (x % 3 === 0) {
      ctx.fillRect(x + 12, topY - 12, Math.max(18, w - 28), 12);
    }
  }

  // Mid-distance Saigon rooftop terraces & water-tower silhouettes
  ctx.fillStyle = midColor;
  const midBlocks: ReadonlyArray<[number, number, number]> = [
    [14, 344, 140], [280, 356, 128], [492, 336, 122], [684, 352, 144],
    [880, 332, 118], [1076, 354, 134], [1292, 338, 128], [1486, 360, 124],
    [1694, 340, 138], [1922, 356, 130], [2138, 336, 142], [2368, 352, 126],
    [2552, 342, 124],
  ];
  for (const [x, topY, w] of midBlocks) {
    ctx.fillRect(x, topY, w, 514 - topY);
    ctx.fillRect(x + w - 26, topY - 16, 18, 16);
  }
}

/**
 * Concept-art inspired 4-period cinematic skies (`2688x810`) with distant rooftops & layered backlit clouds.
 */
export function renderHdSky(ctx: CanvasRenderingContext2D, mode: LightingMode): void {
  if (mode === "day") {
    const bands: Array<[number, number, string]> = [
      [0, 86, "#5d9ec4"],
      [86, 86, "#7ab4d1"],
      [172, 92, "#a3cfdc"],
      [264, 96, "#cde4e2"],
      [360, 210, "#ecead8"],
    ];
    for (const [y, h, color] of bands) {
      ctx.fillStyle = color;
      ctx.fillRect(0, y, HD_WORLD_WIDTH, h);
    }
    drawAnimeCloud(ctx, 180, 118, 160, "#fffdf5", "#f4f1e8", "#cfe0e6");
    drawAnimeCloud(ctx, 560, 92, 210, "#fffdf5", "#f4f1e8", "#cfe0e6");
    drawAnimeCloud(ctx, 1080, 110, 174, "#fffdf5", "#f4f1e8", "#cfe0e6");
    drawAnimeCloud(ctx, 1540, 88, 224, "#fffdf5", "#f4f1e8", "#cfe0e6");
    drawAnimeCloud(ctx, 2040, 116, 186, "#fffdf5", "#f4f1e8", "#cfe0e6");
    drawAnimeCloud(ctx, 2410, 94, 170, "#fffdf5", "#f4f1e8", "#cfe0e6");
    drawDistantCitySilhouette(ctx, mode);
    return;
  }

  if (mode === "dawn") {
    const bands: Array<[number, number, string]> = [
      [0, 84, "#4b6b96"],
      [84, 84, "#798fb2"],
      [168, 92, "#bfa0a8"],
      [260, 94, "#e8bd9a"],
      [354, 216, "#fbe2be"],
    ];
    for (const [y, h, color] of bands) {
      ctx.fillStyle = color;
      ctx.fillRect(0, y, HD_WORLD_WIDTH, h);
    }
    drawAnimeCloud(ctx, 210, 126, 170, "#ffefe0", "#f4cbb2", "#c8a1a8");
    drawAnimeCloud(ctx, 640, 102, 224, "#ffefe0", "#f4cbb2", "#c8a1a8");
    drawAnimeCloud(ctx, 1160, 124, 164, "#ffefe0", "#f4cbb2", "#c8a1a8");
    drawAnimeCloud(ctx, 1660, 104, 216, "#ffefe0", "#f4cbb2", "#c8a1a8");
    drawAnimeCloud(ctx, 2180, 122, 192, "#ffefe0", "#f4cbb2", "#c8a1a8");
    drawDistantCitySilhouette(ctx, mode);
    return;
  }

  if (mode === "dusk") {
    // Signature approved concept-art twilight: teal-indigo zenith -> violet -> coral -> warm gold
    const bands: Array<[number, number, string]> = [
      [0, 68, "#296991"],
      [68, 72, "#4b6496"],
      [140, 76, "#886492"],
      [216, 82, "#c8727e"],
      [298, 92, "#ec9d72"],
      [390, 180, "#f5ca8a"],
    ];
    for (const [y, h, color] of bands) {
      ctx.fillStyle = color;
      ctx.fillRect(0, y, HD_WORLD_WIDTH, h);
    }
    drawAnimeCloud(ctx, 160, 134, 176, "#ffd8a6", "#f29d92", "#915f86");
    drawAnimeCloud(ctx, 520, 110, 240, "#ffd8a6", "#f29d92", "#915f86");
    drawAnimeCloud(ctx, 970, 96, 198, "#ffd8a6", "#f29d92", "#915f86");
    drawAnimeCloud(ctx, 1360, 142, 168, "#ffd8a6", "#f29d92", "#915f86");
    drawAnimeCloud(ctx, 1780, 106, 226, "#ffd8a6", "#f29d92", "#915f86");
    drawAnimeCloud(ctx, 2240, 128, 190, "#ffd8a6", "#f29d92", "#915f86");

    const earlyStars: Array<[number, number]> = [
      [140, 44], [380, 32], [680, 28], [940, 42], [1190, 26], [1480, 54],
      [1760, 30], [2060, 44], [2340, 28], [2560, 52],
    ];
    for (const [sx, sy] of earlyStars) {
      ctx.fillStyle = "#fff1cf";
      ctx.fillRect(sx, sy, 2, 2);
    }
    drawDistantCitySilhouette(ctx, mode);
    return;
  }

  // Night: rich deep cobalt-indigo with crescent moon & crisp starfield
  const bands: Array<[number, number, string]> = [
    [0, 92, "#141d38"],
    [92, 92, "#1b284c"],
    [184, 96, "#253762"],
    [280, 290, "#2f4474"],
  ];
  for (const [y, h, color] of bands) {
    ctx.fillStyle = color;
    ctx.fillRect(0, y, HD_WORLD_WIDTH, h);
  }
  ctx.fillStyle = "#faeec8";
  ctx.fillRect(2390, 42, 28, 28);
  ctx.fillRect(2384, 48, 40, 16);
  ctx.fillRect(2396, 36, 16, 40);
  ctx.fillStyle = "#141d38";
  ctx.fillRect(2402, 34, 24, 30);

  const stars: Array<[number, number]> = [
    [82, 42], [190, 88], [286, 36], [420, 74], [540, 28], [670, 92],
    [790, 46], [890, 68], [980, 34], [1260, 44], [1340, 96], [1490, 52],
    [1640, 32], [1780, 78], [1920, 40], [2040, 88], [2290, 38], [2440, 72], [2580, 44],
  ];
  for (let i = 0; i < stars.length; i++) {
    const [sx, sy] = stars[i]!;
    ctx.fillStyle = i % 3 === 0 ? "#fff3c8" : "#d4e3fa";
    ctx.fillRect(sx, sy, i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2);
  }
  drawDistantCitySilhouette(ctx, mode);
}

function drawRadialGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  intensity: number,
  scaleY = 1,
): void {
  const [r, g, b] = hexToRgb(color);
  if (typeof ctx.createRadialGradient !== "function") {
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(intensity * 0.24).toFixed(3)})`;
    ctx.fillRect(
      Math.round(x - radius),
      Math.round(y - radius * scaleY),
      Math.round(radius * 2),
      Math.round(radius * 2 * scaleY),
    );
    return;
  }

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (scaleY !== 1) ctx.scale(1, scaleY);
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, radius);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${Math.min(0.68, intensity * 0.56).toFixed(3)})`);
  grad.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, ${(intensity * 0.28).toFixed(3)})`);
  grad.addColorStop(0.75, `rgba(${r}, ${g}, ${b}, ${(intensity * 0.08).toFixed(3)})`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHdLight(
  ctx: CanvasRenderingContext2D,
  light: HdLightSource,
  shimmer: number,
  scale: number,
): void {
  const pulse =
    light.kind === "pendant" || light.kind === "cart" || light.kind === "road_reflection"
      ? shimmer * (Math.cos(light.flickerPhase) >= 0 ? 1 : -0.5)
      : 0;
  const eff = Math.max(0.06, Math.min(1, (light.intensity + pulse) * scale));

  if (light.kind === "streetlamp") {
    const [r, g, b] = hexToRgb(light.color);
    if (typeof ctx.createLinearGradient === "function" && typeof ctx.beginPath === "function") {
      const cone = ctx.createLinearGradient(light.x, light.y, light.x - 16, 708);
      cone.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(eff * 0.42).toFixed(3)})`);
      cone.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${(eff * 0.14).toFixed(3)})`);
      cone.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(light.x - 8, light.y);
      ctx.lineTo(light.x + 8, light.y);
      ctx.lineTo(light.x + 118, 708);
      ctx.lineTo(light.x - 134, 708);
      ctx.closePath();
      ctx.fill();
    }
    drawRadialGlow(ctx, light.x, light.y + 2, 42, light.color, eff * 0.9, 0.72);
    drawRadialGlow(ctx, light.x - 12, 694, 130, light.color, eff * 0.65, 0.28);
    return;
  }

  if (light.kind === "road_reflection") {
    drawRadialGlow(ctx, light.x, light.y, light.radius, light.color, eff * 0.85, light.scaleY ?? 0.2);
    return;
  }

  if (light.kind === "interior") {
    drawRadialGlow(ctx, light.x, light.y, light.radius, light.color, eff * 0.82, light.scaleY ?? 0.72);
    drawRadialGlow(ctx, light.x, 608, light.radius * 0.85, light.color, eff * 0.56, 0.28);
    return;
  }

  drawRadialGlow(ctx, light.x, light.y, light.radius, light.color, eff * 0.86, light.scaleY ?? 0.86);
}

/**
 * Renders static architectural wall contact shadows, directional period cast shadows,
 * and Day dappled foliage sunlight into the offscreen static base canvas.
 */
export function renderHdStaticGroundLighting(
  ctx: CanvasRenderingContext2D,
  lightingMode: LightingMode,
): void {
  ctx.save();
  // Base wall contact shadow seam
  ctx.fillStyle =
    lightingMode === "night" ? "rgba(18, 22, 42, 0.34)" : "rgba(42, 28, 48, 0.24)";
  ctx.fillRect(0, HD_BUILDING_LINE_Y, HD_WORLD_WIDTH, 9);

  // Period-specific directional cast shadow apron across terrazzo sidewalk
  if (lightingMode === "dawn") {
    ctx.fillStyle = "rgba(58, 72, 108, 0.16)";
    ctx.fillRect(0, HD_BUILDING_LINE_Y + 9, HD_WORLD_WIDTH, 24);
    ctx.fillStyle = "rgba(255, 222, 178, 0.11)";
    for (const [px, pw] of [[180, 92], [580, 78], [940, 128], [1440, 84], [1980, 118], [2400, 82]] as const) {
      ctx.fillRect(px, HD_BUILDING_LINE_Y + 34, pw, 16);
    }
  } else if (lightingMode === "dusk") {
    ctx.fillStyle = "rgba(68, 40, 78, 0.18)";
    ctx.fillRect(0, HD_BUILDING_LINE_Y + 9, HD_WORLD_WIDTH, 20);
  } else if (lightingMode === "night") {
    ctx.fillStyle = "rgba(14, 18, 36, 0.2)";
    ctx.fillRect(0, HD_BUILDING_LINE_Y + 9, HD_WORLD_WIDTH, 16);
  } else {
    ctx.fillStyle = "rgba(42, 28, 48, 0.11)";
    ctx.fillRect(0, HD_BUILDING_LINE_Y + 9, HD_WORLD_WIDTH, 14);
    ctx.fillStyle = "rgba(255, 246, 214, 0.15)";
    for (const [px, py, pw] of [
      [140, 598, 52], [410, 610, 48], [680, 594, 46], [890, 616, 62],
      [1138, 602, 54], [1390, 612, 48], [1960, 608, 68], [2410, 612, 56],
    ] as const) {
      ctx.fillRect(px, py, pw, 12);
    }
  }
  ctx.restore();
}

/**
 * Bakes a non-uniform vertical & directional color-grading map for a single cached `multiply` blit.
 * CRITICAL: Keeps upper sky y = 0..220 pure #ffffff so the world zenith matches
 * `renderHdViewportSkyExtension` with zero visible horizontal seam.
 */
export function renderHdGradeMap(ctx: CanvasRenderingContext2D, mode: LightingMode): void {
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);

  if (mode === "day") {
    ctx.restore();
    return;
  }

  if (typeof ctx.createLinearGradient === "function") {
    const grad = ctx.createLinearGradient(0, 220, 0, HD_WORLD_HEIGHT);
    if (mode === "dawn") {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.28, "#f6e0ce");
      grad.addColorStop(0.65, "#e0c8c0");
      grad.addColorStop(1, "#c8b8bc");
    } else if (mode === "dusk") {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.24, "#cbb2c4");
      grad.addColorStop(0.62, "#a88ab0");
      grad.addColorStop(1, "#8c74a2");
    } else {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.22, "#8094bf");
      grad.addColorStop(0.58, "#6a80b0");
      grad.addColorStop(1, "#5c709e");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 220, HD_WORLD_WIDTH, HD_WORLD_HEIGHT - 220);
  } else {
    ctx.fillStyle = mode === "dawn" ? "#e0c8c0" : mode === "dusk" ? "#a88ab0" : "#6c80ad";
    ctx.fillRect(0, 220, HD_WORLD_WIDTH, HD_WORLD_HEIGHT - 220);
  }

  // Subtle directional warm-side sunlight bounce (Dawn left, Dusk right)
  if (mode === "dawn" && typeof ctx.createLinearGradient === "function") {
    ctx.globalCompositeOperation = "screen";
    const sunRim = ctx.createLinearGradient(0, 0, HD_WORLD_WIDTH * 0.55, 0);
    sunRim.addColorStop(0, "rgba(255, 212, 162, 0.16)");
    sunRim.addColorStop(1, "rgba(255, 212, 162, 0)");
    ctx.fillStyle = sunRim;
    ctx.fillRect(0, 240, HD_WORLD_WIDTH, HD_WORLD_HEIGHT - 240);
  } else if (mode === "dusk" && typeof ctx.createLinearGradient === "function") {
    ctx.globalCompositeOperation = "screen";
    const sunsetRim = ctx.createLinearGradient(HD_WORLD_WIDTH, 0, HD_WORLD_WIDTH * 0.42, 0);
    sunsetRim.addColorStop(0, "rgba(248, 164, 118, 0.15)");
    sunsetRim.addColorStop(1, "rgba(248, 164, 118, 0)");
    ctx.fillStyle = sunsetRim;
    ctx.fillRect(0, 240, HD_WORLD_WIDTH, HD_WORLD_HEIGHT - 240);
  }
  ctx.restore();
}

/**
 * Seamless upper-sky extension drawn above `rect.y` in Fit / tall viewports.
 * Matches `renderHdSky`'s exact zenith hex at y = topH with layered clouds & stars.
 */
export function renderHdViewportSkyExtension(
  ctx: CanvasRenderingContext2D,
  viewportW: number,
  topH: number,
  lightingMode: LightingMode,
): void {
  if (topH <= 0) return;
  ctx.save();
  const zenithHex =
    lightingMode === "night"
      ? "#0d162c"
      : lightingMode === "dusk"
        ? "#18466a"
        : lightingMode === "dawn"
          ? "#344f76"
          : "#417ea6";
  const seamHex =
    lightingMode === "night"
      ? "#141d38"
      : lightingMode === "dusk"
        ? "#296991"
        : lightingMode === "dawn"
          ? "#4b6b96"
          : "#5d9ec4";

  if (typeof ctx.createLinearGradient === "function") {
    const grad = ctx.createLinearGradient(0, 0, 0, topH);
    grad.addColorStop(0, zenithHex);
    grad.addColorStop(1, seamHex);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = seamHex;
  }
  ctx.fillRect(0, 0, viewportW, topH + 1);

  if (lightingMode === "night" || lightingMode === "dusk") {
    const starColor = lightingMode === "night" ? "#e8f0ff" : "#ffe8c2";
    const step = lightingMode === "night" ? 96 : 152;
    for (let sx = 42; sx < viewportW; sx += step) {
      const sy = Math.max(8, ((sx * 37) % Math.max(16, Math.round(topH - 12))));
      ctx.fillStyle = starColor;
      ctx.fillRect(sx, sy, (sx % 3 === 0 ? 3 : 2), (sx % 3 === 0 ? 3 : 2));
    }
  } else {
    const cloudTop = lightingMode === "dawn" ? "#ffefe0" : "#f7f9fc";
    const cloudMid = lightingMode === "dawn" ? "#f4cbb2" : "#e6eff5";
    const cloudSh = lightingMode === "dawn" ? "#b799aa" : "#b8d2e2";
    const count = Math.max(2, Math.ceil(viewportW / 320));
    for (let i = 0; i < count; i++) {
      const cx = i * 320 + 60;
      const cy = Math.max(20, Math.round(topH * (i % 2 === 0 ? 0.56 : 0.36)));
      drawAnimeCloud(ctx, cx, cy, 138 + (i % 3) * 24, cloudTop, cloudMid, cloudSh);
    }
  }
  ctx.restore();
}

/**
 * Seamless lower foreground extension drawn below `rect.y + rect.height` in Fit / tall viewports.
 * Extends asphalt road apron, curb lip, iron guardrail, and corner foliage planters.
 */
export function renderHdViewportForegroundExtension(
  ctx: CanvasRenderingContext2D,
  viewportW: number,
  startY: number,
  bottomH: number,
  lightingMode: LightingMode,
  atlas?: LoadedHdAtlas | null,
): void {
  if (bottomH <= 0) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const apronColor =
    lightingMode === "night"
      ? "#31354a"
      : lightingMode === "dusk"
        ? "#4a435a"
        : lightingMode === "dawn"
          ? "#555060"
          : "#5a5866";
  const deepRoad =
    lightingMode === "night"
      ? "#222536"
      : lightingMode === "dusk"
        ? "#352f42"
        : lightingMode === "dawn"
          ? "#413d4c"
          : "#464452";
  const curbHi =
    lightingMode === "night"
      ? "#3f465e"
      : lightingMode === "dusk"
        ? "#6a596c"
        : "#7e7682";
  const seamLine =
    lightingMode === "night"
      ? "#1b1e2e"
      : lightingMode === "dusk"
        ? "#2c2638"
        : "#383444";

  // Extended near-side concrete promenade apron directly under the in-world iron guardrail
  // (no duplicate guardrail bar; rich stepped depth & slab seams for fullscreen framing)
  ctx.fillStyle = apronColor;
  ctx.fillRect(0, startY, viewportW, Math.min(22, bottomH));
  ctx.fillStyle = curbHi;
  ctx.fillRect(0, startY, viewportW, 3);
  ctx.fillStyle = deepRoad;
  ctx.fillRect(0, startY + 22, viewportW, Math.max(0, bottomH - 22));
  ctx.fillStyle = seamLine;
  ctx.fillRect(0, startY + 21, viewportW, 2);

  // Subtle horizontal perspective slab courses & vertical stone joints
  for (let rowY = startY + 52; rowY < startY + bottomH; rowY += 36) {
    ctx.fillStyle = seamLine;
    ctx.fillRect(0, rowY, viewportW, 2);
  }
  ctx.fillStyle = seamLine;
  for (let sx = 0; sx < viewportW; sx += 96) {
    ctx.fillRect(sx, startY + 22, 2, bottomH - 22);
  }
  // Subtle atmospheric darkening gradient toward very bottom edge
  if (typeof ctx.createLinearGradient === "function" && bottomH > 12) {
    const shade = ctx.createLinearGradient(0, startY, 0, startY + bottomH);
    shade.addColorStop(0, "rgba(12, 14, 24, 0)");
    shade.addColorStop(1, lightingMode === "night" ? "rgba(8, 10, 22, 0.48)" : "rgba(18, 16, 28, 0.28)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, startY, viewportW, bottomH);
  }

  // Corner botanical silhouettes framing left/right edges when atlas is ready
  const groundSheet = atlas?.sheets.hdGroundFg;
  if (groundSheet && bottomH >= 48) {
    const leafMeta = getHdSpriteMeta("hd_fg_leaves");
    ctx.globalAlpha = lightingMode === "night" ? 0.55 : 0.82;
    ctx.drawImage(
      groundSheet,
      leafMeta.x,
      leafMeta.y,
      leafMeta.w,
      leafMeta.h,
      -18,
      Math.round(startY + bottomH - leafMeta.h * 0.72),
      leafMeta.w,
      leafMeta.h,
    );
    const flwMeta = getHdSpriteMeta("hd_fg_flowers");
    ctx.drawImage(
      groundSheet,
      flwMeta.x,
      flwMeta.y,
      flwMeta.w,
      flwMeta.h,
      Math.round(viewportW - flwMeta.w + 22),
      Math.round(startY + bottomH - flwMeta.h * 0.72),
      flwMeta.w,
      flwMeta.h,
    );
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/**
 * Bakes all local light gradients & wet-asphalt reflection streaks for the active
 * lighting mode into an opaque-black offscreen lightmap suitable for a single `screen` blit.
 */
export function renderHdLightMap(ctx: CanvasRenderingContext2D, scene: HdSceneModel): void {
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);

  if (scene.lightingMode === "day") {
    ctx.restore();
    return;
  }

  ctx.globalCompositeOperation = "screen";
  for (const light of scene.lights) {
    if (scene.lightingMode === "dawn") {
      if (light.kind === "road_reflection") continue;
      drawHdLight(ctx, light, 0, 0.36);
    } else if (scene.lightingMode === "dusk") {
      drawHdLight(ctx, light, 0, light.kind === "road_reflection" ? 0.92 : 0.78);
    } else {
      drawHdLight(ctx, light, 0, 1.0);
    }
  }
  ctx.restore();
}

/**
 * Separates ambient color grading, directional shadows, local light pools,
 * and wet-asphalt reflections across Dawn / Day / Dusk / Night.
 * When `lightMapCanvas` is supplied, replaces per-frame radial gradients with one GPU-friendly blit.
 */
export function renderHdLightingPass(
  ctx: CanvasRenderingContext2D,
  scene: HdSceneModel,
  elapsedMs: number,
  reducedMotion: boolean,
  lightMapCanvas?: HTMLCanvasElement,
  gradeCanvas?: HTMLCanvasElement,
  clipMin = 0,
  clipW = HD_WORLD_WIDTH,
): void {
  if (scene.lightingMode === "day") {
    if (!lightMapCanvas) {
      renderHdStaticGroundLighting(ctx, "day");
    }
    return;
  }

  if (!lightMapCanvas) {
    renderHdStaticGroundLighting(ctx, scene.lightingMode);
  }

  const shimmer = reducedMotion ? 0 : Math.sin(elapsedMs / 850) > 0.35 ? 0.045 : 0;
  const lightMapAlpha = reducedMotion ? 1 : Math.sin(elapsedMs / 850) > 0.35 ? 1.0 : 0.94;

  const drawLights = (scaleFor: (light: HdLightSource) => number) => {
    if (lightMapCanvas) {
      ctx.globalAlpha = lightMapAlpha;
      ctx.drawImage(lightMapCanvas, clipMin, 0, clipW, HD_WORLD_HEIGHT, clipMin, 0, clipW, HD_WORLD_HEIGHT);
      ctx.globalAlpha = 1;
      return;
    }
    for (const light of scene.lights) {
      const s = scaleFor(light);
      if (s <= 0) continue;
      drawHdLight(ctx, light, shimmer, s);
    }
  };

  if (scene.lightingMode === "dawn") {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    if (gradeCanvas) {
      ctx.drawImage(gradeCanvas, clipMin, 0, clipW, HD_WORLD_HEIGHT, clipMin, 0, clipW, HD_WORLD_HEIGHT);
    } else {
      ctx.fillStyle = "#dfcbc0";
      ctx.fillRect(clipMin, 220, clipW, HD_WORLD_HEIGHT - 220);
    }
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    drawLights((l) => (l.kind === "road_reflection" ? 0 : 0.36));
    ctx.restore();
    return;
  }

  if (scene.lightingMode === "dusk") {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    if (gradeCanvas) {
      ctx.drawImage(gradeCanvas, clipMin, 0, clipW, HD_WORLD_HEIGHT, clipMin, 0, clipW, HD_WORLD_HEIGHT);
    } else {
      ctx.fillStyle = "#a588aa";
      ctx.fillRect(clipMin, 220, clipW, HD_WORLD_HEIGHT - 220);
    }
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    drawLights((l) => (l.kind === "road_reflection" ? 0.92 : 0.78));
    ctx.restore();
    return;
  }

  // Night: rich readable deep indigo ambient + crisp warm pools & wet road reflections
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  if (gradeCanvas) {
    ctx.drawImage(gradeCanvas, clipMin, 0, clipW, HD_WORLD_HEIGHT, clipMin, 0, clipW, HD_WORLD_HEIGHT);
  } else {
    ctx.fillStyle = "#6c80ad";
    ctx.fillRect(clipMin, 220, clipW, HD_WORLD_HEIGHT - 220);
  }
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  drawLights(() => 1.0);
  ctx.restore();
}
