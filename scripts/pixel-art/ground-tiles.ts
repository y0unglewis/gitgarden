import { PixelBuffer, seededHash, withAlpha } from "./canvas-buffer";
import { PAL } from "./palette";

const TILE = 32;

function drawTerrazzoBase(buf: PixelBuffer, ox: number, oy: number, seed: number, weathered: boolean): void {
  // Warm terracotta/terrazzo sidewalk square tiles (16x16 sub-tiles = 2x2 per 32x32)
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const subX = ox + tx * 16;
      const subY = oy + ty * 16;
      const checker = (tx + ty) % 2 === 0;
      const base = weathered
        ? checker ? PAL.tileMid : PAL.tileBase
        : checker ? PAL.tileBase : PAL.tileHi;

      buf.rect(subX, subY, 16, 16, base);

      // Subtle top-left bevel highlight & bottom-right shadow
      buf.rect(subX, subY, 15, 1, checker ? PAL.tileHi : "#dcc2aa");
      buf.rect(subX, subY, 1, 15, checker ? PAL.tileHi : "#dcc2aa");
      buf.rect(subX, subY + 15, 16, 1, PAL.tileGrout);
      buf.rect(subX + 15, subY, 1, 16, PAL.tileGrout);
      buf.rect(subX + 1, subY + 14, 14, 1, PAL.tileShade);
      buf.rect(subX + 14, subY + 1, 1, 14, PAL.tileShade);

      // Inner terrazzo diamond/speckle aggregate (clean intentional clusters)
      for (let py = 2; py < 14; py += 2) {
        for (let px = 2; px < 14; px += 2) {
          const r = seededHash(subX + px, subY + py, seed + tx * 11 + ty * 23);
          if (r < 0.14) buf.set(subX + px, subY + py, PAL.creamBase);
          else if (r < 0.25) buf.set(subX + px + 1, subY + py, PAL.tileShade);
          else if (weathered && r > 0.88) buf.rect(subX + px, subY + py, 2, 1, PAL.concMid);
        }
      }

      // Faint inner frame groove (classic Saigon vỉa hè sidewalk tile pattern)
      buf.outlineRect(subX + 3, subY + 3, 10, 10, PAL.tileMid);
      buf.rect(subX + 4, subY + 4, 8, 1, PAL.tileHi);
    }
  }
}

function drawCurbEdge(buf: PixelBuffer, ox: number, oy: number, seed: number, notch: boolean, moss: boolean): void {
  // Top sidewalk strip (y=0..18), chamfered granite curb lip (y=18..24), curb face (y=24..30), gutter shadow (y=30..32)
  drawTerrazzoBase(buf, ox, oy, seed, moss);
  // Overwrite bottom portion with raised stone curb
  buf.rect(ox, oy + 18, 32, 1, PAL.tileGrout);
  buf.rect(ox, oy + 19, 32, 5, PAL.creamMid);
  buf.rect(ox, oy + 19, 32, 1, PAL.creamHi);
  buf.speckle(ox, oy + 20, 32, 4, PAL.concBase, 0.28, seed + 5);
  buf.speckle(ox, oy + 20, 32, 4, PAL.creamShade, 0.2, seed + 9);

  // Stone block seams
  buf.rect(ox + 15, oy + 19, 1, 11, PAL.concShade);
  buf.rect(ox + 16, oy + 19, 1, 11, PAL.creamHi);
  buf.rect(ox + 31, oy + 19, 1, 11, PAL.concShade);

  // Vertical curb face
  buf.rect(ox, oy + 24, 32, 6, PAL.concShade);
  buf.ditherRect(ox, oy + 24, 32, 2, PAL.concMid, PAL.concShade, "checker");
  buf.rect(ox, oy + 29, 32, 1, PAL.concDeep);
  buf.speckle(ox, oy + 24, 32, 6, PAL.concDeep, 0.22, seed + 19);

  // Wet gutter shadow along street contact
  buf.rect(ox, oy + 30, 32, 2, PAL.concDeep);
  buf.rect(ox, oy + 31, 32, 1, PAL.concCrack);

  if (notch) {
    // Recessed roadside storm drain inlet notch in curb
    buf.rect(ox + 8, oy + 21, 16, 10, PAL.ironDark);
    buf.rect(ox + 8, oy + 20, 16, 1, PAL.concDeep);
    for (let bx = 10; bx <= 22; bx += 3) {
      buf.rect(ox + bx, oy + 22, 1, 8, PAL.ironBase);
    }
    buf.rect(ox + 9, oy + 29, 14, 1, PAL.ironShade);
    buf.rect(ox + 6, oy + 30, 20, 2, withAlpha(PAL.shadowHex, 0.55), true);
  }

  if (moss) {
    for (let px = 0; px < 32; px++) {
      const r = seededHash(ox + px, oy + 24, seed + 31);
      if (r < 0.35) buf.set(ox + px, oy + 29, PAL.mossDark);
      if (r < 0.2) buf.set(ox + px, oy + 28, PAL.mossBase);
      if (r < 0.14) buf.set(ox + px, oy + 19, PAL.mossBase);
    }
  }
}

function drawConcreteBase(buf: PixelBuffer, ox: number, oy: number, seed: number, variant: "a" | "b" | "c" | "d"): void {
  buf.rect(ox, oy, TILE, TILE, PAL.concBase);

  // Handcrafted smooth 4x2 & 3x2 weathered concrete mottling (dramatically calmer than 1px noise!)
  for (let py = 0; py < TILE; py += 2) {
    for (let px = 0; px < TILE; px += 4) {
      const n = seededHash(px, py, seed);
      if (n < 0.18) {
        buf.rect(ox + px, oy + py, Math.min(4, TILE - px), 2, PAL.concMid);
      } else if (n > 0.84) {
        buf.rect(ox + px, oy + py, Math.min(3, TILE - px), 1, PAL.concHi);
      } else if (n > 0.42 && n < 0.46) {
        buf.set(ox + px + 1, oy + py, PAL.concShade);
      }
    }
  }
  // Faint horizontal weathered sheen strip
  buf.textureClusters(ox, oy, TILE, TILE, "#9f9588", 0.16, seed + 29, 4, 1);

  if (variant === "b") {
    // Faint horizontal expansion joint seam
    buf.rect(ox, oy + 15, TILE, 1, PAL.concShade);
    buf.rect(ox, oy + 16, TILE, 1, PAL.concHi);
    buf.speckle(ox, oy + 15, TILE, 1, PAL.concBase, 0.25, seed + 3);
  } else if (variant === "c") {
    // Weathered organic branching crack
    buf.line(ox + 6, oy + 4, ox + 12, oy + 11, PAL.concCrack);
    buf.line(ox + 12, oy + 11, ox + 15, oy + 19, PAL.concCrack);
    buf.line(ox + 15, oy + 19, ox + 21, oy + 24, PAL.concCrack);
    buf.line(ox + 12, oy + 11, ox + 19, oy + 10, PAL.concDeep);
    // Subtle sunlit edge along crack
    buf.line(ox + 7, oy + 4, ox + 13, oy + 11, PAL.concHi);
    buf.line(ox + 16, oy + 19, ox + 22, oy + 24, PAL.concHi);
  } else if (variant === "d") {
    // Subtle organic weathered mortar patch (no harsh square border!)
    for (let py = 6; py < 26; py++) {
      for (let px = 4; px < 26; px++) {
        const dx = (px - 15) / 11;
        const dy = (py - 16) / 10;
        if (dx * dx + dy * dy + (seededHash(px, py, seed + 44) - 0.5) * 0.35 < 0.78) {
          buf.set(ox + px, oy + py, seededHash(px, py, seed + 51) < 0.4 ? PAL.concMid : PAL.concShade);
        }
      }
    }
    buf.speckle(ox + 6, oy + 8, 18, 16, PAL.concBase, 0.32, seed + 59);
  }
}

export function buildGroundTileset(): PixelBuffer {
  // 8 columns x 3 rows = 256 x 96
  const buf = new PixelBuffer(256, 96);

  // Row 0: Sidewalk tiles & curbs
  // (0,0) sidewalk_clean
  drawTerrazzoBase(buf, 0, 0, 101, false);
  // (1,0) sidewalk_weathered
  drawTerrazzoBase(buf, 32, 0, 102, true);
  // (2,0) sidewalk_moss_crack
  drawTerrazzoBase(buf, 64, 0, 103, true);
  buf.line(64 + 6, 0 + 8, 64 + 14, 0 + 18, PAL.concCrack);
  buf.line(64 + 14, 0 + 18, 64 + 22, 0 + 23, PAL.concCrack);
  buf.set(64 + 13, 0 + 17, PAL.mossBase);
  buf.set(64 + 14, 0 + 17, PAL.mossDark);
  buf.set(64 + 15, 0 + 18, PAL.mossBase);
  buf.set(64 + 18, 0 + 21, PAL.mossDark);
  buf.set(64 + 7, 0 + 9, PAL.mossBase);

  // (3,0) curb_normal
  drawCurbEdge(buf, 96, 0, 104, false, false);
  // (4,0) curb_moss
  drawCurbEdge(buf, 128, 0, 105, false, true);
  // (5,0) curb_drain_notch
  drawCurbEdge(buf, 160, 0, 106, true, true);

  // (6,0) sidewalk_wall_shadow (top edge meets buildings)
  drawTerrazzoBase(buf, 192, 0, 107, true);
  buf.rect(192, 0, 32, 3, withAlpha(PAL.shadowHex, 0.45), true);
  buf.rect(192, 3, 32, 3, withAlpha(PAL.shadowHex, 0.25), true);
  for (let py = 6; py < 9; py++) {
    for (let px = 0; px < 32; px++) {
      if ((px + py) % 2 === 0) {
        buf.blend(192 + px, py, withAlpha(PAL.shadowHex, 0.16));
      }
    }
  }

  // (7,0) doorway_threshold (tiled granite entrance step)
  drawTerrazzoBase(buf, 224, 0, 108, false);
  buf.rect(224 + 2, 0, 28, 12, PAL.creamShade);
  buf.rect(224 + 2, 1, 28, 9, PAL.creamMid);
  buf.rect(224 + 2, 1, 28, 1, PAL.creamHi);
  buf.rect(224 + 2, 10, 28, 2, PAL.concDeep);
  for (let gx = 224 + 8; gx < 252; gx += 7) {
    buf.rect(gx, 1, 1, 10, PAL.concShade);
  }

  // Row 1: Weathered alley concrete, manhole, drain, stains
  drawConcreteBase(buf, 0, 32, 201, "a");
  drawConcreteBase(buf, 32, 32, 202, "b");
  drawConcreteBase(buf, 64, 32, 203, "c");
  drawConcreteBase(buf, 96, 32, 204, "d");

  // (4,1) concrete_manhole
  drawConcreteBase(buf, 128, 32, 205, "a");
  // Circular cast-iron manhole cover (nắp cống) in 3/4 oval perspective
  buf.ellipse(128 + 16, 32 + 17, 11, 8, PAL.concDeep);
  buf.ellipse(128 + 16, 32 + 16, 10, 7, PAL.ironDark);
  buf.ellipse(128 + 16, 32 + 16, 9, 6, PAL.ironBase);
  // Subtle specular rim
  buf.ellipse(128 + 15, 32 + 15, 7, 4, PAL.ironShade);
  for (let px = -5; px <= 5; px += 2) {
    for (let py = -3; py <= 3; py += 2) {
      if ((px * px) / 28 + (py * py) / 11 <= 1) {
        buf.set(128 + 16 + px, 32 + 16 + py, PAL.ironHi);
        buf.set(128 + 16 + px + 1, 32 + 16 + py + 1, PAL.ironDark);
      }
    }
  }
  buf.set(128 + 16, 32 + 16, PAL.ironDark);
  buf.set(128 + 15, 32 + 15, PAL.ironDark);

  // (5,1) concrete_drain_grate
  drawConcreteBase(buf, 160, 32, 206, "a");
  buf.rect(160 + 5, 32 + 9, 22, 14, PAL.concDeep);
  buf.outlineRect(160 + 6, 32 + 10, 20, 12, PAL.ironShade);
  buf.rect(160 + 7, 32 + 11, 18, 10, PAL.ironDark);
  for (let gx = 160 + 8; gx <= 160 + 23; gx += 3) {
    buf.rect(gx, 32 + 11, 1, 10, PAL.ironBase);
    buf.set(gx, 32 + 11, PAL.ironHi);
  }
  buf.rect(160 + 7, 32 + 15, 18, 1, PAL.ironShade);
  buf.rect(160 + 5, 32 + 8, 22, 1, PAL.concHi);
  buf.rect(160 + 7, 32 + 23, 18, 1, PAL.concDamp);

  // (6,1) concrete_damp_stain
  drawConcreteBase(buf, 192, 32, 207, "a");
  buf.ellipse(192 + 14, 32 + 15, 10, 7, withAlpha(PAL.concDamp, 0.55), true);
  buf.ellipse(192 + 18, 32 + 18, 8, 5, withAlpha(PAL.concDeep, 0.45), true);
  buf.ellipse(192 + 13, 32 + 14, 6, 3, withAlpha(PAL.concCrack, 0.3), true);
  buf.set(192 + 12, 32 + 13, PAL.concHi);
  buf.set(192 + 15, 32 + 16, PAL.mossDark);

  // (7,1) concrete_oil_stain
  drawConcreteBase(buf, 224, 32, 208, "b");
  buf.ellipse(224 + 17, 32 + 16, 7, 5, withAlpha(PAL.concOil, 0.7), true);
  buf.ellipse(224 + 16, 32 + 15, 4, 2, withAlpha("#3c4856", 0.5), true);
  buf.set(224 + 15, 32 + 15, "#606a78");
  buf.set(224 + 18, 32 + 16, "#58495c");

  // Row 2: Foreground curb / opposite gutter / street details
  // (0,2) fg_curb_normal
  drawConcreteBase(buf, 0, 64, 301, "a");
  buf.rect(0, 64 + 12, 32, 2, PAL.concDeep);
  buf.rect(0, 64 + 14, 32, 2, PAL.creamShade);
  buf.rect(0, 64 + 14, 32, 1, PAL.creamHi);
  buf.rect(0, 64 + 16, 32, 16, PAL.tileShade);
  buf.speckle(0, 64 + 16, 32, 16, PAL.tileMid, 0.35, 311);
  buf.speckle(0, 64 + 16, 32, 16, PAL.tileGrout, 0.16, 312);
  buf.rect(0 + 15, 64 + 14, 1, 18, PAL.concShade);
  buf.rect(0 + 31, 64 + 14, 1, 18, PAL.concShade);

  // (1,2) fg_curb_cracked
  drawConcreteBase(buf, 32, 64, 302, "c");
  buf.rect(32, 64 + 12, 32, 2, PAL.concDeep);
  buf.rect(32, 64 + 14, 32, 2, PAL.creamShade);
  buf.rect(32, 64 + 14, 32, 1, PAL.creamHi);
  buf.rect(32, 64 + 16, 32, 16, PAL.tileShade);
  buf.speckle(32, 64 + 16, 32, 16, PAL.tileMid, 0.3, 321);
  buf.line(32 + 9, 64 + 14, 32 + 13, 64 + 24, PAL.concCrack);
  buf.line(32 + 13, 64 + 24, 32 + 11, 64 + 31, PAL.concCrack);
  buf.set(32 + 8, 64 + 13, PAL.mossDark);
  buf.set(32 + 9, 64 + 13, PAL.mossBase);

  // (2,2) fg_curb_moss
  drawConcreteBase(buf, 64, 64, 303, "a");
  buf.rect(64, 64 + 12, 32, 2, PAL.concDeep);
  buf.rect(64, 64 + 14, 32, 2, PAL.creamShade);
  buf.rect(64, 64 + 14, 32, 1, PAL.creamHi);
  buf.rect(64, 64 + 16, 32, 16, PAL.tileShade);
  buf.speckle(64, 64 + 16, 32, 16, PAL.tileMid, 0.35, 331);
  for (let px = 0; px < 32; px++) {
    const r = seededHash(64 + px, 64 + 12, 333);
    if (r < 0.42) buf.set(64 + px, 64 + 12, PAL.mossDark);
    if (r < 0.28) buf.set(64 + px, 64 + 13, PAL.mossBase);
    if (r < 0.16) buf.set(64 + px, 64 + 11, PAL.mossDark);
  }

  // (3,2) alley_gutter_mid
  drawConcreteBase(buf, 96, 64, 304, "a");
  buf.rect(96, 64, 32, 4, PAL.concDeep);
  buf.rect(96, 64 + 2, 32, 1, PAL.concCrack);
  buf.ditherRect(96, 64 + 4, 32, 2, PAL.concShade, PAL.concBase, "checker");

  // (4,2) alley_center_seam
  drawConcreteBase(buf, 128, 64, 305, "a");
  buf.rect(128, 64 + 14, 32, 2, PAL.concMid);
  buf.rect(128, 64 + 15, 32, 1, PAL.concShade);
  buf.speckle(128, 64 + 14, 32, 2, PAL.concHi, 0.18, 344);

  // (5,2) leaf_litter_concrete
  drawConcreteBase(buf, 160, 64, 306, "b");
  const leafSpots: Array<[number, number, string]> = [
    [6, 12, PAL.ochreShade], [7, 13, PAL.ochreMid],
    [18, 22, PAL.brickShade], [19, 22, PAL.ochreMid],
    [24, 8, PAL.mossBase], [25, 9, PAL.ochreShade],
    [11, 26, PAL.ochreMid],
  ];
  for (const [lx, ly, lc] of leafSpots) {
    buf.set(160 + lx, 64 + ly, lc);
    buf.set(160 + lx + 1, 64 + ly, PAL.concCrack);
  }

  // (6,2) paver_accent
  drawTerrazzoBase(buf, 192, 64, 307, true);
  buf.rect(192 + 6, 64 + 6, 20, 20, PAL.creamMid);
  buf.outlineRect(192 + 6, 64 + 6, 20, 20, PAL.tileGrout);
  buf.outlineRect(192 + 8, 64 + 8, 16, 16, PAL.brickShade);

  // (7,2) wet_puddle_concrete
  drawConcreteBase(buf, 224, 64, 308, "a");
  buf.ellipse(224 + 16, 64 + 16, 10, 6, PAL.concDeep);
  buf.ellipse(224 + 16, 64 + 16, 8, 4, "#4b5a69");
  buf.rect(224 + 12, 64 + 14, 5, 1, "#7b8fa3");
  buf.rect(224 + 17, 64 + 15, 3, 1, "#6c8094");

  return buf;
}
