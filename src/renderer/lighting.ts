import type { AlleySceneModel, LightSource, LightingMode } from "@/engine/scene-types";
import { SCENE_HEIGHT, SCENE_WIDTH } from "@/engine/tilemap";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Renders the pixel-banded background sky for the expanded 960x540 Saigon neighborhood.
 * Soft warm morning daylight vs calm readable blue-charcoal dusk sky with crisp pixel stars.
 */
export function renderSky(
  ctx: CanvasRenderingContext2D,
  lightingMode: LightingMode,
): void {
  if (lightingMode === "day") {
    ctx.fillStyle = "#8cb4c9";
    ctx.fillRect(0, 0, SCENE_WIDTH, 48);
    ctx.fillStyle = "#a8c7d7";
    ctx.fillRect(0, 48, SCENE_WIDTH, 48);
    ctx.fillStyle = "#c9dad8";
    ctx.fillRect(0, 96, SCENE_WIDTH, 56);
    ctx.fillStyle = "#e7e4d3";
    ctx.fillRect(0, 152, SCENE_WIDTH, 60);
    ctx.fillStyle = "#f2e5c9";
    ctx.fillRect(0, 212, SCENE_WIDTH, 148);

    // Subtle crisp pixel clouds drifting across the wider neighborhood sky
    const clouds: Array<[number, number, number]> = [
      [156, 42, 74],
      [392, 62, 108],
      [564, 38, 66],
      [786, 54, 82],
    ];
    for (const [cx, cy, cw] of clouds) {
      ctx.fillStyle = "#f7f3e8";
      ctx.fillRect(cx, cy, cw, 10);
      ctx.fillRect(cx + 12, cy - 8, cw - 24, 8);
      ctx.fillRect(cx + 22, cy - 13, Math.max(12, cw - 52), 5);
      ctx.fillStyle = "#dde7e8";
      ctx.fillRect(cx + 2, cy + 8, cw - 4, 2);
    }
  } else {
    // Calm indigo-charcoal evening sky (keeps rooftops & silhouettes clearly legible!)
    ctx.fillStyle = "#1a243b";
    ctx.fillRect(0, 0, SCENE_WIDTH, 54);
    ctx.fillStyle = "#222f4b";
    ctx.fillRect(0, 54, SCENE_WIDTH, 58);
    ctx.fillStyle = "#2c3d5e";
    ctx.fillRect(0, 112, SCENE_WIDTH, 68);
    ctx.fillStyle = "#36496e";
    ctx.fillRect(0, 180, SCENE_WIDTH, 178);

    // Subtle warm crescent moon peeking above the low café roofline
    ctx.fillStyle = "#f7ebcb";
    ctx.fillRect(466, 46, 16, 16);
    ctx.fillRect(462, 50, 24, 8);
    ctx.fillRect(470, 42, 8, 24);
    ctx.fillStyle = "#1a243b";
    ctx.fillRect(474, 42, 14, 18);
    ctx.fillRect(470, 46, 14, 10);

    // Crisp deterministic starfield
    const stars: Array<[number, number]> = [
      [88, 28], [174, 52], [238, 24], [326, 70], [412, 34],
      [548, 26], [612, 66], [692, 42], [776, 22], [858, 56],
      [918, 32], [142, 92], [386, 108], [642, 96], [818, 84],
    ];
    for (let i = 0; i < stars.length; i++) {
      const [sx, sy] = stars[i]!;
      ctx.fillStyle = i % 3 === 0 ? "#fff4cf" : "#d8e3f5";
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
  }
}

/**
 * Draws a soft atmospheric radial light glow that preserves crisp underlying pixel edges.
 */
function drawSoftRadialLight(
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
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(intensity * 0.25).toFixed(3)})`;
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
  if (scaleY !== 1) {
    ctx.scale(1, scaleY);
  }
  const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, radius);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${Math.min(0.65, intensity * 0.56).toFixed(3)})`);
  grad.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, ${(intensity * 0.3).toFixed(3)})`);
  grad.addColorStop(0.7, `rgba(${r}, ${g}, ${b}, ${(intensity * 0.1).toFixed(3)})`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Applies Day or Night atmospheric lighting over the 960x540 neighborhood.
 * Phase 1.1 Night refinement: lighter cool blue-charcoal multiply grade (`#6b7fa8`)
 * and subtle dusk tint (`0.16`) so characters, vehicles, bricks, and shops stay clearly
 * readable while preserving a calm Saigon nighttime mood.
 */
export function renderLightingPass(
  ctx: CanvasRenderingContext2D,
  scene: AlleySceneModel,
  elapsedMs: number,
  reducedMotion: boolean,
): void {
  if (scene.lightingMode === "day") {
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(255, 242, 208, 0.04)";
    ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    ctx.restore();
    return;
  }

  // Calm nocturnal color grade — preserves plaster, vehicle, and character readability
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "#6b7fa8";
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(22, 34, 58, 0.16)";
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const shimmerStep = reducedMotion
    ? 0
    : Math.sin(elapsedMs / 950) > 0.45
      ? 0.05
      : 0;

  ctx.globalCompositeOperation = "screen";
  for (const light of scene.lights) {
    drawLightSource(ctx, light, shimmerStep);
  }
  ctx.restore();
}

function drawLightSource(
  ctx: CanvasRenderingContext2D,
  light: LightSource,
  shimmer: number,
): void {
  const pulse =
    light.kind === "bulb" || light.kind === "lantern" || light.kind === "cart"
      ? shimmer * (Math.cos(light.flickerPhase) >= 0 ? 1 : -0.6)
      : 0;
  const effAlpha = Math.max(0.12, Math.min(1, light.intensity + pulse));

  if (light.kind === "streetlamp") {
    const [r, g, b] = hexToRgb(light.color);
    if (typeof ctx.createLinearGradient === "function" && typeof ctx.beginPath === "function") {
      const coneGrad = ctx.createLinearGradient(light.x, light.y, light.x - 10, 466);
      coneGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(effAlpha * 0.42).toFixed(3)})`);
      coneGrad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${(effAlpha * 0.16).toFixed(3)})`);
      coneGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(light.x - 5, light.y);
      ctx.lineTo(light.x + 5, light.y);
      ctx.lineTo(light.x + 64, 466);
      ctx.lineTo(light.x - 76, 466);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(effAlpha * 0.18).toFixed(3)})`;
      ctx.fillRect(Math.round(light.x - 40), Math.round(light.y), 80, 180);
    }

    drawSoftRadialLight(ctx, light.x, light.y + 1, 26, light.color, effAlpha * 0.85, 0.72);
    ctx.fillStyle = "#fff7d4";
    ctx.fillRect(Math.round(light.x - 3), Math.round(light.y - 1), 6, 3);
    drawSoftRadialLight(ctx, light.x - 8, 456, 78, light.color, effAlpha * 0.68, 0.28);
    return;
  }

  if (light.kind === "shopfront") {
    drawSoftRadialLight(ctx, light.x, light.y, light.radius, light.color, effAlpha * 0.76, 0.68);
    drawSoftRadialLight(ctx, light.x, 386, light.radius * 0.9, light.color, effAlpha * 0.5, 0.34);
    return;
  }

  if (light.kind === "cart") {
    drawSoftRadialLight(ctx, light.x, light.y, light.radius, light.color, effAlpha * 0.82, 0.78);
    ctx.fillStyle = "#fff7d4";
    ctx.fillRect(Math.round(light.x - 1), Math.round(light.y - 6), 3, 2);
    return;
  }

  if (light.kind === "alley") {
    drawSoftRadialLight(ctx, light.x, light.y, light.radius, light.color, effAlpha * 0.78, 0.95);
    ctx.fillStyle = "#fff7d4";
    ctx.fillRect(Math.round(light.x - 1), Math.round(light.y - 1), 3, 3);
    return;
  }

  if (light.kind === "bulb" || light.kind === "lantern") {
    drawSoftRadialLight(ctx, light.x, light.y, light.radius, light.color, effAlpha, 0.86);
    drawSoftRadialLight(ctx, light.x, 396, light.radius * 0.95, light.color, effAlpha * 0.58, 0.34);
    ctx.fillStyle = "#fff8dc";
    ctx.fillRect(Math.round(light.x - 1), Math.round(light.y - 1), 3, 3);
    return;
  }

  if (light.kind === "garland") {
    drawSoftRadialLight(ctx, light.x, light.y, light.radius, light.color, effAlpha * 0.72, 0.42);
    return;
  }

  drawSoftRadialLight(ctx, light.x, light.y, light.radius, light.color, effAlpha * 0.72, 0.88);
}
