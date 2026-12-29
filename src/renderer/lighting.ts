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
 * Artistic local-time atmospheres: dawn (05-06), day (07-16), dusk (17-18), night (19-04).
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
    return;
  }

  if (lightingMode === "dawn") {
    // Soft rose-amber morning horizon blending into cool pale sky blue
    ctx.fillStyle = "#5f7ea0";
    ctx.fillRect(0, 0, SCENE_WIDTH, 48);
    ctx.fillStyle = "#879cb4";
    ctx.fillRect(0, 48, SCENE_WIDTH, 50);
    ctx.fillStyle = "#cfa8a6";
    ctx.fillRect(0, 98, SCENE_WIDTH, 56);
    ctx.fillStyle = "#ecc29e";
    ctx.fillRect(0, 154, SCENE_WIDTH, 58);
    ctx.fillStyle = "#f8dfbc";
    ctx.fillRect(0, 212, SCENE_WIDTH, 148);

    const clouds: Array<[number, number, number]> = [
      [156, 46, 74],
      [392, 64, 108],
      [564, 42, 66],
      [786, 56, 82],
    ];
    for (const [cx, cy, cw] of clouds) {
      ctx.fillStyle = "#fce7d2";
      ctx.fillRect(cx, cy, cw, 10);
      ctx.fillRect(cx + 12, cy - 8, cw - 24, 8);
      ctx.fillRect(cx + 22, cy - 13, Math.max(12, cw - 52), 5);
      ctx.fillStyle = "#d9a9a7";
      ctx.fillRect(cx + 2, cy + 8, cw - 4, 2);
    }
    return;
  }

  if (lightingMode === "dusk") {
    // Muted violet-indigo zenith warming to amber-coral sunset glow
    ctx.fillStyle = "#2b3556";
    ctx.fillRect(0, 0, SCENE_WIDTH, 50);
    ctx.fillStyle = "#4c486b";
    ctx.fillRect(0, 50, SCENE_WIDTH, 52);
    ctx.fillStyle = "#8f616a";
    ctx.fillRect(0, 102, SCENE_WIDTH, 58);
    ctx.fillStyle = "#c98562";
    ctx.fillRect(0, 160, SCENE_WIDTH, 54);
    ctx.fillStyle = "#e6b07c";
    ctx.fillRect(0, 214, SCENE_WIDTH, 146);

    const clouds: Array<[number, number, number]> = [
      [164, 52, 74],
      [404, 70, 108],
      [576, 44, 66],
      [796, 60, 82],
    ];
    for (const [cx, cy, cw] of clouds) {
      ctx.fillStyle = "#f2b889";
      ctx.fillRect(cx, cy, cw, 10);
      ctx.fillRect(cx + 12, cy - 8, cw - 24, 8);
      ctx.fillRect(cx + 22, cy - 13, Math.max(12, cw - 52), 5);
      ctx.fillStyle = "#9c616c";
      ctx.fillRect(cx + 2, cy + 8, cw - 4, 2);
    }

    // First evening stars near the upper zenith
    const earlyStars: Array<[number, number]> = [
      [96, 26], [268, 30], [548, 24], [768, 22], [912, 34],
    ];
    for (const [sx, sy] of earlyStars) {
      ctx.fillStyle = "#f6e7c8";
      ctx.fillRect(sx, sy, 1, 1);
    }
    return;
  }

  // Night: calm indigo-charcoal evening sky (keeps rooftops & silhouettes clearly legible)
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
 * Applies Dawn, Day, Dusk, or Night atmospheric lighting over the 960x540 neighborhood.
 * Preserves sharp pixel readability across every period while shifting sky warmth and lamp glow.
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

  const shimmerStep = reducedMotion
    ? 0
    : Math.sin(elapsedMs / 950) > 0.45
      ? 0.05
      : 0;

  if (scene.lightingMode === "dawn") {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = "#d9c2b2";
    ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(244, 188, 138, 0.08)";
    ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

    ctx.globalCompositeOperation = "screen";
    for (const light of scene.lights) {
      drawLightSource(ctx, light, shimmerStep, 0.42);
    }
    ctx.restore();
    return;
  }

  if (scene.lightingMode === "dusk") {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = "#a38fa3";
    ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(196, 114, 86, 0.10)";
    ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

    ctx.globalCompositeOperation = "screen";
    for (const light of scene.lights) {
      drawLightSource(ctx, light, shimmerStep, 0.68);
    }
    ctx.restore();
    return;
  }

  // Night: calm nocturnal color grade - preserves plaster, vehicle, and character readability
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "#6b7fa8";
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(22, 34, 58, 0.16)";
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.globalCompositeOperation = "screen";
  for (const light of scene.lights) {
    drawLightSource(ctx, light, shimmerStep, 1.0);
  }
  ctx.restore();
}

function drawLightSource(
  ctx: CanvasRenderingContext2D,
  light: LightSource,
  shimmer: number,
  intensityScale: number,
): void {
  const pulse =
    light.kind === "bulb" || light.kind === "lantern" || light.kind === "cart"
      ? shimmer * (Math.cos(light.flickerPhase) >= 0 ? 1 : -0.6)
      : 0;
  const effAlpha = Math.max(0.08, Math.min(1, (light.intensity + pulse) * intensityScale));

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
