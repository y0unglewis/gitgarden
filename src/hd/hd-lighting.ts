import type { LightingMode } from "@/engine/scene-types";
import { HD_BUILDING_LINE_Y, HD_WORLD_HEIGHT, HD_WORLD_WIDTH } from "./hd-registry";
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

/**
 * Concept-art inspired 4-period cinematic skies (`1440x810`) with layered backlit anime clouds.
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
    drawAnimeCloud(ctx, 1030, 110, 174, "#fffdf5", "#f4f1e8", "#cfe0e6");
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
    drawAnimeCloud(ctx, 1080, 124, 164, "#ffefe0", "#f4cbb2", "#c8a1a8");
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
    drawAnimeCloud(ctx, 1220, 150, 148, "#ffd8a6", "#f29d92", "#915f86");

    const earlyStars: Array<[number, number]> = [
      [140, 44], [380, 32], [680, 28], [940, 42], [1190, 26], [1370, 54],
    ];
    for (const [sx, sy] of earlyStars) {
      ctx.fillStyle = "#fff1cf";
      ctx.fillRect(sx, sy, 2, 2);
    }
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
  ctx.fillRect(1140, 58, 28, 28);
  ctx.fillRect(1134, 64, 40, 16);
  ctx.fillRect(1146, 52, 16, 40);
  ctx.fillStyle = "#141d38";
  ctx.fillRect(1152, 50, 24, 30);

  const stars: Array<[number, number]> = [
    [82, 42], [190, 88], [286, 36], [420, 74], [540, 28], [670, 92],
    [790, 46], [890, 68], [980, 34], [1260, 44], [1340, 96], [1390, 52],
  ];
  for (let i = 0; i < stars.length; i++) {
    const [sx, sy] = stars[i]!;
    ctx.fillStyle = i % 3 === 0 ? "#fff3c8" : "#d4e3fa";
    ctx.fillRect(sx, sy, i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2);
  }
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
 * Renders static architectural wall contact shadows & Day dappled foliage sunlight
 * into the offscreen static base canvas (once per seed/lightingMode change).
 */
export function renderHdStaticGroundLighting(
  ctx: CanvasRenderingContext2D,
  lightingMode: LightingMode,
): void {
  // Architectural contact shadow & awning cast shadow across the terrazzo sidewalk
  ctx.save();
  ctx.fillStyle = "rgba(42, 28, 48, 0.22)";
  ctx.fillRect(0, HD_BUILDING_LINE_Y, HD_WORLD_WIDTH, 10);
  ctx.fillStyle = "rgba(42, 28, 48, 0.11)";
  ctx.fillRect(0, HD_BUILDING_LINE_Y + 10, HD_WORLD_WIDTH, 14);
  if (lightingMode === "day") {
    ctx.fillStyle = "rgba(255, 246, 214, 0.14)";
    ctx.fillRect(490, 594, 48, 12);
    ctx.fillRect(584, 616, 62, 10);
    ctx.fillRect(838, 602, 54, 12);
    ctx.fillRect(942, 624, 42, 10);
    ctx.fillStyle = "rgba(255, 242, 212, 0.04)";
    ctx.fillRect(0, 0, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);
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
): void {
  if (scene.lightingMode === "day") {
    if (!lightMapCanvas) {
      // Fallback path when static ground lighting was not pre-baked into staticCanvas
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
      ctx.drawImage(lightMapCanvas, 0, 0);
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
    ctx.fillStyle = "#dfcbc0";
    ctx.fillRect(0, 0, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(248, 198, 152, 0.09)";
    ctx.fillRect(0, 0, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);
    ctx.globalCompositeOperation = "screen";
    drawLights((l) => (l.kind === "road_reflection" ? 0 : 0.36));
    ctx.restore();
    return;
  }

  if (scene.lightingMode === "dusk") {
    // Signature golden-violet twilight grade matching the approved concept art
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = "#a588aa";
    ctx.fillRect(0, 0, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(208, 114, 96, 0.12)";
    ctx.fillRect(0, 0, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);
    ctx.globalCompositeOperation = "screen";
    drawLights((l) => (l.kind === "road_reflection" ? 0.92 : 0.78));
    ctx.restore();
    return;
  }

  // Night: rich readable deep indigo ambient + crisp warm pools & wet road reflections
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "#6c80ad";
  ctx.fillRect(0, 0, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(18, 28, 56, 0.2)";
  ctx.fillRect(0, 0, HD_WORLD_WIDTH, HD_WORLD_HEIGHT);
  ctx.globalCompositeOperation = "screen";
  drawLights(() => 1.0);
  ctx.restore();
}
