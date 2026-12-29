import { PixelBuffer, seededHash, withAlpha } from "./canvas-buffer";
import { PAL } from "./palette";

/**
 * Modular Vietnamese Alley Architecture Sprite Sheet (512 x 288).
 * NOT a single static background — individual townhouses, signboard, awnings,
 * closed shutter, rooftop water tank, utility pole, emissive windows, and distant skyline.
 */

function paintWeatheredPlaster(
  buf: PixelBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  hi: string,
  base: string,
  mid: string,
  shade: string,
  seed: number,
): void {
  buf.rect(x, y, w, h, base);

  // Subtle vertical rain & humidity streaking from eaves
  for (let px = 0; px < w; px++) {
    const streak = seededHash(px, 0, seed + 13);
    if (streak < 0.28) {
      const len = 4 + Math.floor(seededHash(px, 3, seed + 19) * Math.min(26, h));
      for (let py = 0; py < len; py++) {
        buf.set(x + px, y + py, py < len * 0.4 ? shade : mid);
      }
    }
    // Lower damp moss/grime rising from ground
    const damp = seededHash(px, 7, seed + 41);
    if (damp < 0.7) {
      const dh = 3 + Math.floor(damp * 12);
      for (let py = h - dh; py < h; py++) {
        if (py >= 0) {
          buf.set(x + px, y + py, py > h - 4 ? PAL.ochreMoldDark : PAL.ochreMold);
        }
      }
    }
  }

  // Intentional weathered plaster clusters (smooth, handcrafted — no noisy TV static!)
  buf.textureClusters(x, y + 6, w, Math.max(0, h - 18), mid, 0.14, seed + 5, 4, 2);
  buf.textureClusters(x, y + 4, w, Math.max(0, h - 24), hi, 0.08, seed + 17, 3, 2);
  buf.textureClusters(x, y + 10, w, Math.max(0, h - 22), shade, 0.06, seed + 29, 2, 2);
}

function drawExposedBrickPatch(buf: PixelBuffer, x: number, y: number, w: number, h: number, seed: number): void {
  // Irregular plaster edge revealing red Saigon terracotta bricks + mortar
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const dx = (px - w / 2) / (w / 2);
      const dy = (py - h / 2) / (h / 2);
      const edgeNoise = (seededHash(px, py, seed) - 0.5) * 0.45;
      if (dx * dx + dy * dy + edgeNoise > 0.92) continue;

      const row = Math.floor(py / 4);
      const offset = (row % 2) * 4;
      const inMortarY = py % 4 === 0;
      const inMortarX = (px + offset) % 8 === 0;

      if (inMortarY || inMortarX) {
        buf.set(x + px, y + py, row % 2 === 0 ? PAL.mortar : PAL.mortarDark);
      } else {
        const shade = seededHash(Math.floor((px + offset) / 8), row, seed + 7);
        if (shade < 0.25) buf.set(x + px, y + py, PAL.brickDark);
        else if (shade < 0.65) buf.set(x + px, y + py, PAL.brickBase);
        else buf.set(x + px, y + py, PAL.brickHi);
      }
    }
  }
}

function drawLouveredShutterWindow(
  buf: PixelBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  shutterColor: "green" | "wood",
): void {
  const sHi = shutterColor === "green" ? PAL.shutterHi : PAL.woodHi;
  const sBase = shutterColor === "green" ? PAL.shutterBase : PAL.woodBase;
  const sMid = shutterColor === "green" ? PAL.shutterMid : PAL.woodMid;
  const sDeep = shutterColor === "green" ? PAL.shutterDeep : PAL.woodDark;

  // Recessed cream plaster surround
  buf.rect(x - 2, y - 2, w + 4, h + 4, PAL.creamShade);
  buf.rect(x - 1, y - 1, w + 2, h + 2, PAL.creamHi);
  buf.rect(x, y, w, h, PAL.outWarm);

  // Dark room interior behind slats
  buf.rect(x + 1, y + 1, w - 2, h - 2, "#24222b");

  // Half-open louvered shutters on left & right sides
  const panelW = Math.floor(w / 2) - 1;
  // Left shutter
  buf.rect(x + 1, y + 1, panelW, h - 2, sBase);
  buf.outlineRect(x + 1, y + 1, panelW, h - 2, sDeep);
  for (let sy = y + 3; sy < y + h - 3; sy += 3) {
    buf.rect(x + 2, sy, panelW - 2, 1, sHi);
    buf.rect(x + 2, sy + 1, panelW - 2, 1, sMid);
  }

  // Right shutter
  const rx = x + w - panelW - 1;
  buf.rect(rx, y + 1, panelW, h - 2, sBase);
  buf.outlineRect(rx, y + 1, panelW, h - 2, sDeep);
  for (let sy = y + 3; sy < y + h - 3; sy += 3) {
    buf.rect(rx + 1, sy, panelW - 2, 1, sHi);
    buf.rect(rx + 1, sy + 1, panelW - 2, 1, sMid);
  }

  // Subtle vertical iron bars visible in center slit
  const cx = x + Math.floor(w / 2);
  buf.rect(cx, y + 1, 1, h - 2, PAL.ironBase);

  // Stone window sill with drop shadow
  buf.rect(x - 3, y + h, w + 6, 3, PAL.creamMid);
  buf.rect(x - 3, y + h, w + 6, 1, PAL.creamHi);
  buf.rect(x - 2, y + h + 3, w + 4, 2, withAlpha(PAL.shadowHex, 0.38), true);
}

function drawWroughtIronBalcony(buf: PixelBuffer, x: number, y: number, w: number, h: number): void {
  // Slab floor
  buf.rect(x - 2, y + h - 3, w + 4, 4, PAL.creamBase);
  buf.rect(x - 2, y + h - 3, w + 4, 1, PAL.creamHi);
  buf.rect(x - 2, y + h, w + 4, 1, PAL.creamShade);
  buf.rect(x, y + h + 1, w, 3, withAlpha(PAL.shadowHex, 0.4), true);

  // Wrought iron top & bottom rails
  buf.rect(x, y, w, 1, PAL.outCool);
  buf.rect(x, y + 1, w, 1, PAL.ironHi);
  buf.rect(x, y + h - 4, w, 1, PAL.ironShade);

  // Vertical spindles & diamond scrollwork
  for (let px = x + 1; px < x + w - 1; px += 6) {
    buf.rect(px, y + 1, 1, h - 5, PAL.ironBase);
    buf.set(px, y + 2, PAL.ironHi);
    if (px + 4 < x + w - 1) {
      buf.set(px + 2, y + Math.floor(h / 2) - 2, PAL.ironBase);
      buf.set(px + 3, y + Math.floor(h / 2) - 1, PAL.ironShade);
      buf.set(px + 3, y + Math.floor(h / 2) - 3, PAL.ironHi);
      buf.set(px + 4, y + Math.floor(h / 2) - 2, PAL.ironBase);
    }
  }
  buf.rect(x, y, 1, h - 3, PAL.outCool);
  buf.rect(x + w - 1, y, 1, h - 3, PAL.outCool);
}

function drawCorrugatedAwning(
  buf: PixelBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  rusty: boolean,
): void {
  // Slanted zinc corrugated metal ribs with rust streaks
  for (let px = 0; px < w; px++) {
    const rib = px % 4;
    for (let py = 0; py < h; py++) {
      let c: string = PAL.zincBase;
      if (rib === 0) c = PAL.zincHi;
      else if (rib === 2) c = PAL.zincMid;
      else if (rib === 3) c = PAL.zincShade;

      if (py === 0) c = PAL.zincHi;
      if (py === h - 1) c = PAL.zincDeep;

      const rustNoise = seededHash(px, py, 912);
      if (rusty && py > h - 4 && (px % 17 < 3 || rustNoise < 0.18)) {
        c = rustNoise < 0.08 ? PAL.rustDark : PAL.rustBase;
      } else if (rusty && py <= h - 4 && px % 23 === 0 && rustNoise < 0.45) {
        c = PAL.rustBase;
      }
      buf.set(x + px, y + py, c);
    }
  }
  buf.rect(x, y + h, w, 3, withAlpha(PAL.shadowHex, 0.45), true);
}

function drawAccordionGate(buf: PixelBuffer, x: number, y: number, w: number, h: number, folded: boolean): void {
  if (folded) {
    // Folded open to the left & right edges of doorway
    const sideW = 10;
    for (const sx of [x, x + w - sideW]) {
      buf.rect(sx, y, sideW, h, PAL.shutterDeep);
      for (let i = 0; i < sideW; i += 2) {
        buf.rect(sx + i, y, 1, h, PAL.shutterHi);
        buf.rect(sx + i + 1, y, 1, h, PAL.shutterMid);
      }
      // Diagonal lattice accents
      for (let py = y + 6; py < y + h - 4; py += 12) {
        buf.rect(sx + 1, py, sideW - 2, 1, PAL.ironHi);
      }
    }
    return;
  }

  // Full closed Saigon accordion iron shutter (`cửa sắt kéo`)
  buf.rect(x, y, w, h, PAL.shutterDeep);
  for (let px = 0; px < w; px += 4) {
    buf.rect(x + px, y, 1, h, PAL.shutterHi);
    buf.rect(x + px + 1, y, 1, h, PAL.shutterBase);
    buf.rect(x + px + 2, y, 1, h, PAL.shutterMid);
    buf.rect(x + px + 3, y, 1, h, PAL.shutterDeep);
  }
  // Scissor lattice bars across entire gate
  for (let py = y + 8; py < y + h - 6; py += 14) {
    buf.rect(x, py, w, 2, PAL.ironShade);
    buf.rect(x, py, w, 1, PAL.ironHi);
    for (let px = x + 2; px < x + w - 4; px += 8) {
      buf.line(px, py + 2, px + 6, py + 11, PAL.shutterHi);
      buf.line(px + 6, py + 2, px, py + 11, PAL.shutterMid);
    }
  }
  // Padlock & handle in center
  const cx = x + Math.floor(w / 2);
  buf.rect(cx - 2, y + h - 18, 4, 5, PAL.goldShade);
  buf.rect(cx - 1, y + h - 17, 2, 3, PAL.goldText);
  buf.rect(cx - 1, y + h - 20, 2, 2, PAL.ironHi);

  // Grime at bottom rail
  buf.rect(x, y + h - 2, w, 2, PAL.ironDark);
}

function drawElectricMeter(buf: PixelBuffer, x: number, y: number): void {
  buf.rect(x, y, 10, 14, PAL.ironShade);
  buf.outlineRect(x, y, 10, 14, PAL.outCool);
  buf.rect(x + 1, y + 1, 8, 12, PAL.zincMid);
  buf.rect(x + 2, y + 2, 6, 4, "#242b33");
  buf.rect(x + 3, y + 3, 4, 1, PAL.creamBase);
  buf.rect(x + 2, y + 8, 6, 3, PAL.ironBase);
  buf.rect(x + 1, y + 13, 8, 1, PAL.zincDeep);
  // Conduit pipe going up
  buf.rect(x + 4, y - 10, 2, 10, PAL.zincShade);
  buf.rect(x + 4, y - 10, 1, 10, PAL.zincHi);
}

export function buildArchitectureSheet(): PixelBuffer {
  const buf = new PixelBuffer(512, 288);

  // --- 1. townhouse_left (0, 0, 140, 126) ---
  {
    const ox = 0, oy = 0, w = 140, h = 126;
    // Roof parapet trim
    buf.rect(ox, oy, w, 8, PAL.creamBase);
    buf.rect(ox, oy, w, 2, PAL.creamHi);
    buf.rect(ox, oy + 6, w, 2, PAL.creamShade);
    buf.rect(ox, oy + 8, w, 2, withAlpha(PAL.shadowHex, 0.35), true);

    // Upper & lower ochre weathered plaster facade
    paintWeatheredPlaster(buf, ox, oy + 10, w, h - 10, PAL.ochreHi, PAL.ochreBase, PAL.ochreMid, PAL.ochreShade, 11);

    // Vertical pilasters on edges
    buf.rect(ox, oy + 8, 6, h - 8, PAL.ochreMid);
    buf.rect(ox, oy + 8, 2, h - 8, PAL.ochreHi);
    buf.rect(ox + w - 5, oy + 8, 5, h - 8, PAL.ochreShade);
    buf.rect(ox + w - 1, oy + 8, 1, h - 8, PAL.outWarm);

    // Exposed brick patches (authentic aged Saigon plaster)
    drawExposedBrickPatch(buf, ox + 10, oy + 92, 22, 18, 201);
    drawExposedBrickPatch(buf, ox + 98, oy + 16, 16, 12, 202);

    // Upstairs twin green louvered shutter windows
    drawLouveredShutterWindow(buf, ox + 22, oy + 20, 30, 34, "green");
    drawLouveredShutterWindow(buf, ox + 78, oy + 20, 30, 34, "green");

    // Balcony railing across upper floor
    drawWroughtIronBalcony(buf, ox + 16, oy + 46, 102, 14);

    // Flower box perched on balcony
    buf.rect(ox + 24, oy + 41, 24, 6, PAL.brickShade);
    buf.rect(ox + 24, oy + 41, 24, 1, PAL.brickHi);
    for (let fx = ox + 25; fx < ox + 47; fx += 2) {
      const fh = 3 + Math.floor(seededHash(fx, 1, 77) * 5);
      buf.rect(fx, oy + 41 - fh, 2, fh, PAL.leafBase);
      buf.set(fx, oy + 41 - fh, PAL.leafHi);
      if (seededHash(fx, 2, 88) < 0.45) {
        buf.set(fx, oy + 40 - fh, PAL.bougHi);
        buf.set(fx + 1, oy + 41 - fh, PAL.bougBase);
      }
    }

    // Corrugated galvanized metal eave above ground floor
    drawCorrugatedAwning(buf, ox + 6, oy + 63, 128, 10, true);

    // Ground floor wooden/iron door & folded accordion gate
    buf.rect(ox + 34, oy + 78, 60, 48, "#29211d"); // interior recess
    // Subtle dark hallway depth
    buf.rect(ox + 44, oy + 82, 40, 40, "#382c24");
    buf.rect(ox + 50, oy + 88, 28, 18, "#45372e");
    drawAccordionGate(buf, ox + 34, oy + 78, 60, 48, true);
    buf.rect(ox + 32, oy + 76, 64, 3, PAL.creamMid);
    buf.rect(ox + 32, oy + 76, 64, 1, PAL.creamHi);

    // Vintage house number plaque ("18/4")
    buf.rect(ox + 102, oy + 82, 16, 8, "#1e4473");
    buf.outlineRect(ox + 102, oy + 82, 16, 8, PAL.creamHi);
    buf.drawPixelText("18", ox + 105, oy + 84, PAL.creamHi, undefined, 1);

    // Wall-mounted electric meter box
    drawElectricMeter(buf, ox + 120, oy + 84);

    // Base plinth along ground edge
    buf.rect(ox, oy + h - 4, w, 4, PAL.concShade);
    buf.rect(ox, oy + h - 4, w, 1, PAL.concHi);
    buf.rect(ox, oy + h - 1, w, 1, PAL.outWarm);
  }

  // --- 2. townhouse_cafe (144, 0, 192, 126) ---
  {
    const ox = 144, oy = 0, w = 192, h = 126;
    // Decorative stepped Saigon parapet cornice
    buf.rect(ox, oy + 2, w, 8, PAL.creamBase);
    buf.rect(ox + 44, oy, 104, 10, PAL.creamHi);
    buf.rect(ox + 44, oy + 8, 104, 2, PAL.creamShade);
    buf.rect(ox, oy + 8, w, 2, PAL.ochreShade);
    // Ornamental diamond vent motif in parapet
    for (let px = ox + 58; px < ox + 138; px += 16) {
      buf.rect(px, oy + 3, 6, 3, PAL.ochreDeep);
      buf.rect(px + 1, oy + 4, 4, 1, PAL.outWarm);
    }

    // Main warm ochre facade
    paintWeatheredPlaster(buf, ox, oy + 10, w, h - 10, PAL.ochreHi, "#e3bc6e", PAL.ochreBase, PAL.ochreShade, 33);

    // Cream side pilasters & molding band
    buf.rect(ox, oy + 10, 8, h - 10, PAL.creamBase);
    buf.rect(ox, oy + 10, 2, h - 10, PAL.creamHi);
    buf.rect(ox + 7, oy + 10, 1, h - 10, PAL.creamShade);
    buf.rect(ox + w - 8, oy + 10, 8, h - 10, PAL.creamBase);
    buf.rect(ox + w - 8, oy + 10, 1, h - 10, PAL.creamHi);
    buf.rect(ox + w - 1, oy + 10, 1, h - 10, PAL.outWarm);
    buf.rect(ox, oy + 62, w, 4, PAL.creamMid);
    buf.rect(ox, oy + 62, w, 1, PAL.creamHi);

    // Upstairs twin arched/louvered balcony doors + center window
    drawLouveredShutterWindow(buf, ox + 22, oy + 20, 32, 34, "wood");
    drawLouveredShutterWindow(buf, ox + 78, oy + 18, 36, 36, "wood");
    drawLouveredShutterWindow(buf, ox + 138, oy + 20, 32, 34, "wood");

    // Full-width wrought-iron balcony railing
    drawWroughtIronBalcony(buf, ox + 14, oy + 46, 164, 15);

    // Lush spilling bougainvillea from balcony corner
    buf.ellipse(ox + 26, oy + 48, 12, 7, PAL.leafDark);
    buf.ellipse(ox + 25, oy + 46, 10, 5, PAL.leafBase);
    buf.ellipse(ox + 24, oy + 44, 6, 3, PAL.leafHi);
    const petals: Array<[number, number]> = [
      [18, 45], [22, 43], [27, 47], [30, 44], [20, 49], [25, 51], [32, 49], [16, 48],
    ];
    for (const [bx, by] of petals) {
      buf.set(ox + bx, oy + by, PAL.bougBase);
      buf.set(ox + bx, oy + by - 1, PAL.bougHi);
    }

    // Open café ground floor frontage (x+24..x+168, y+70..y+126)
    const fx = ox + 24, fy = oy + 72, fw = 144, fh = 54;
    buf.rect(fx - 3, fy - 2, fw + 6, fh + 2, PAL.creamBase);
    buf.rect(fx - 2, fy - 1, fw + 4, fh + 1, PAL.creamShade);

    // Cozy dim café interior depth (visible behind counter & tables)
    buf.rect(fx, fy, fw, fh, "#3a2b22");
    // Upper interior ceiling shadow
    buf.rect(fx, fy, fw, 10, "#241914");
    // Warm cream ceramic-tiled back wall
    buf.rect(fx + 6, fy + 10, fw - 12, 28, "#7d6854");
    for (let ty = fy + 10; ty < fy + 38; ty += 6) {
      buf.rect(fx + 6, ty, fw - 12, 1, "#665342");
    }
    for (let tx = fx + 6; tx < fx + fw - 6; tx += 8) {
      buf.rect(tx, fy + 10, 1, 28, "#665342");
    }

    // Wooden shelves stocked with coffee jars, tins & cups inside café
    for (const sy of [fy + 18, fy + 27]) {
      buf.rect(fx + 14, sy, 52, 2, PAL.woodDark);
      buf.rect(fx + 14, sy, 52, 1, PAL.woodHi);
      for (let jx = fx + 18; jx < fx + 62; jx += 7) {
        const jarC = (jx % 3 === 0) ? PAL.creamBase : (jx % 2 === 0 ? PAL.ochreBase : PAL.thermosRed);
        buf.rect(jx, sy - 5, 4, 5, jarC);
        buf.rect(jx, sy - 6, 4, 1, PAL.steelBase);
      }
    }

    // Hanging vintage menu board on interior right wall
    buf.rect(fx + 86, fy + 12, 42, 18, "#223029");
    buf.outlineRect(fx + 86, fy + 12, 42, 18, PAL.woodBase);
    for (let ly = fy + 16; ly < fy + 27; ly += 4) {
      buf.rect(fx + 90, ly, 18, 1, PAL.creamBase);
      buf.rect(fx + 114, ly, 9, 1, PAL.goldText);
    }

    // Checkerboard retro café interior floor peeking out at bottom
    for (let py = fy + 38; py < fy + fh; py += 4) {
      for (let px = fx; px < fx + fw; px += 8) {
        const light = ((Math.floor(px / 8) + Math.floor(py / 4)) % 2) === 0;
        buf.rect(px, py, 8, 4, light ? "#948470" : "#5e5144");
      }
    }

    // Interior warm side sconce glow spot (day subtle)
    buf.rect(fx + 70, fy + 10, 4, 5, PAL.creamHi);
    buf.rect(fx + 71, fy + 11, 2, 3, PAL.warmGlow);

    // Subtle open shutter doors folded to edges
    drawAccordionGate(buf, fx, fy, fw, fh, true);

    // Pillar contact shadows & stone base
    buf.rect(ox, oy + h - 4, 24, 4, PAL.concShade);
    buf.rect(ox + w - 24, oy + h - 4, 24, 4, PAL.concShade);
    buf.rect(ox, oy + h - 4, 24, 1, PAL.concHi);
    buf.rect(ox + w - 24, oy + h - 4, 24, 1, PAL.concHi);

    // Exposure brick touch on left lower pillar
    drawExposedBrickPatch(buf, ox + 7, oy + 96, 12, 16, 203);
  }

  // --- 3. townhouse_right (340, 0, 148, 126) ---
  {
    const ox = 340, oy = 0, w = 114, h = 126; // main mint building
    const alleyX = ox + w, alleyW = 34;

    // Mint-teal townhouse
    buf.rect(ox, oy + 6, w, 6, PAL.creamMid);
    buf.rect(ox, oy + 6, w, 1, PAL.creamHi);
    paintWeatheredPlaster(buf, ox, oy + 12, w, h - 12, PAL.mintHi, PAL.mintBase, PAL.mintMid, PAL.mintShade, 55);

    // Subtle faded border edge
    buf.rect(ox, oy + 12, 2, h - 12, PAL.mintHi);
    buf.rect(ox + w - 4, oy + 12, 4, h - 12, PAL.mintDeep);

    // Narrow barred upper window
    drawLouveredShutterWindow(buf, ox + 28, oy + 24, 34, 30, "green");

    // Small vintage concrete air vent grill
    buf.rect(ox + 78, oy + 28, 16, 16, PAL.creamShade);
    for (let vy = oy + 30; vy < oy + 43; vy += 3) {
      buf.rect(ox + 80, vy, 12, 2, PAL.outCool);
    }

    // Corrugated metal awning
    drawCorrugatedAwning(buf, ox + 6, oy + 64, 96, 10, true);

    // Ground-floor corrugated rolling shutter (`cửa cuốn`)
    const sx = ox + 16, sy = oy + 78, sw = 74, sh = 48;
    buf.rect(sx - 2, sy - 2, sw + 4, sh + 2, PAL.creamShade);
    for (let py = 0; py < sh; py++) {
      const slat = py % 4;
      const c = slat === 0 ? PAL.zincHi : slat === 1 ? PAL.zincBase : slat === 2 ? PAL.zincMid : PAL.zincShade;
      buf.rect(sx, sy + py, sw, 1, c);
    }
    buf.speckle(sx, sy, sw, sh, PAL.rustBase, 0.025, 612);
    // Painted faded shutter handle & bottom lock bar
    buf.rect(sx, sy + sh - 5, sw, 5, PAL.zincDeep);
    buf.rect(sx + 32, sy + sh - 4, 10, 2, PAL.ironHi);

    // Vertical rusty rainwater drainpipe down the right corner
    buf.rect(ox + w - 10, oy + 12, 4, h - 12, PAL.zincShade);
    buf.rect(ox + w - 10, oy + 12, 1, h - 12, PAL.zincHi);
    buf.rect(ox + w - 7, oy + 12, 1, h - 12, PAL.zincDeep);
    for (let py = oy + 28; py < oy + h - 8; py += 24) {
      buf.rect(ox + w - 11, py, 6, 2, PAL.rustBase);
    }

    // Exposed brick wear near lower left
    drawExposedBrickPatch(buf, ox + 4, oy + 104, 10, 14, 204);

    // Stone plinth
    buf.rect(ox, oy + h - 4, w, 4, PAL.concShade);
    buf.rect(ox, oy + h - 1, w, 1, PAL.outCool);

    // Recessed deep side-alley mouth on the far right (adds believable Saigon depth!)
    buf.rect(alleyX, oy + 18, alleyW, h - 18, "#22252d");
    // Distant warm lit alley wall at end of narrow passage
    buf.rect(alleyX + 6, oy + 46, 20, 62, "#4d4b52");
    buf.rect(alleyX + 9, oy + 52, 8, 12, "#2f333d");
    buf.rect(alleyX + 9, oy + 52, 6, 10, "#5e5749");
    // Distant alley ground receding
    buf.rect(alleyX, oy + 108, alleyW, 18, PAL.concDeep);
    buf.rect(alleyX + 4, oy + 114, alleyW - 4, 12, PAL.concShade);
    // Perspective cast shadow from mint townhouse
    buf.ditherRect(alleyX, oy + 18, 8, 90, "#1c1e26", "#22252d", "checker");
    // Overhead distant clothesline/wires inside side alley
    buf.line(alleyX, oy + 32, alleyX + alleyW - 1, oy + 38, PAL.outCool);
    buf.line(alleyX, oy + 42, alleyX + alleyW - 1, oy + 40, "#383e4a");
  }

  // --- 4. rooftop_water_tank (0, 134, 36, 28) ---
  {
    const ox = 0, oy = 134;
    // Steel tripod stand legs
    buf.line(ox + 9, oy + 18, ox + 6, oy + 27, PAL.zincDeep);
    buf.line(ox + 26, oy + 18, ox + 29, oy + 27, PAL.zincDeep);
    buf.rect(ox + 17, oy + 19, 2, 8, PAL.zincShade);
    buf.rect(ox + 8, oy + 22, 19, 1, PAL.zincShade);

    // Cylindrical stainless-steel water tank (`bồn nước inox`)
    buf.rect(ox + 6, oy + 4, 24, 16, PAL.steelBase);
    buf.outlineRect(ox + 6, oy + 3, 24, 18, PAL.zincDeep);
    // Cylindrical vertical shading gradient
    buf.rect(ox + 7, oy + 4, 5, 16, PAL.steelHi);
    buf.rect(ox + 12, oy + 4, 6, 16, PAL.steelBase);
    buf.rect(ox + 18, oy + 4, 6, 16, PAL.steelMid);
    buf.rect(ox + 24, oy + 4, 5, 16, PAL.steelShade);
    // Horizontal strengthening ribs
    buf.rect(ox + 7, oy + 8, 22, 1, PAL.steelShade);
    buf.rect(ox + 7, oy + 13, 22, 1, PAL.steelShade);
    // Domed top & cap
    buf.ellipse(ox + 18, oy + 4, 11, 2, PAL.steelHi);
    buf.rect(ox + 15, oy + 1, 6, 3, PAL.zincMid);
    buf.rect(ox + 15, oy + 1, 6, 1, PAL.steelHi);
  }

  // --- 5. cafe_signboard (44, 134, 84, 20) ---
  {
    const ox = 44, oy = 134, w = 84, h = 20;
    // Wooden vintage border frame
    buf.rect(ox, oy, w, h, PAL.woodDark);
    buf.rect(ox + 1, oy + 1, w - 2, h - 2, PAL.signRedShade);
    buf.rect(ox + 2, oy + 2, w - 4, h - 4, PAL.signRedBase);
    buf.rect(ox + 2, oy + 2, w - 4, 1, PAL.signRedHi);
    // Inner cream hairline trim
    buf.outlineRect(ox + 3, oy + 3, w - 6, h - 6, PAL.goldShade);
    // Subtle corner rivets
    for (const [rx, ry] of [[5, 5], [w - 6, 5], [5, h - 6], [w - 6, h - 6]] as const) {
      buf.set(ox + rx, oy + ry, PAL.goldText);
    }
    // Crisp Vietnamese lettering: "CÀ PHÊ HẺM"
    const label = "CÀ PHÊ HẺM";
    const textW = buf.measurePixelText(label, 1);
    const tx = ox + Math.floor((w - textW) / 2);
    buf.drawPixelText(label, tx, oy + 8, PAL.goldText, PAL.signRedDark, 1);
    // Mounting shadow underneath
    buf.rect(ox + 2, oy + h - 1, w - 4, 1, PAL.outWarm);
  }

  // --- 6. cafe_awning_open (136, 134, 144, 28) ---
  {
    const ox = 136, oy = 134, w = 144;
    const stripeW = 8;
    // Sloped canvas roof body
    for (let px = 0; px < w; px++) {
      const isRed = Math.floor(px / stripeW) % 2 === 0;
      const hi = isRed ? PAL.signRedHi : PAL.creamHi;
      const base = isRed ? PAL.signRedBase : PAL.creamBase;
      const shade = isRed ? PAL.signRedShade : PAL.creamMid;
      for (let py = 0; py < 21; py++) {
        let c: string = base;
        if (py < 3) c = hi;
        else if (py > 16) c = shade;
        buf.set(ox + px, oy + py, c);
      }
      // Slight woven canvas dither line
      if (px % 2 === 0) buf.set(ox + px, oy + 10, shade);
    }
    // Iron top mounting bar
    buf.rect(ox, oy, w, 2, PAL.ironShade);
    buf.rect(ox, oy, w, 1, PAL.ironHi);

    // Scalloped front valance edge
    for (let px = 0; px < w; px++) {
      const isRed = Math.floor(px / stripeW) % 2 === 0;
      const local = px % stripeW;
      const drop = local === 0 || local === stripeW - 1 ? 3 : local === 1 || local === stripeW - 2 ? 5 : 6;
      const valBase = isRed ? PAL.signRedShade : PAL.creamShade;
      const valHi = isRed ? PAL.signRedBase : PAL.creamBase;
      for (let py = 21; py < 21 + drop; py++) {
        buf.set(ox + px, oy + py, py === 21 ? valHi : valBase);
      }
      buf.set(ox + px, oy + 21 + drop, PAL.outWarm);
    }
    // Soft underside trim highlight
    buf.rect(ox, oy + 20, w, 1, withAlpha(PAL.shadowHex, 0.35), true);
  }

  // --- 7. cafe_awning_closed (288, 134, 144, 14) ---
  {
    const ox = 288, oy = 134, w = 144;
    buf.rect(ox, oy, w, 2, PAL.ironShade);
    buf.rect(ox, oy, w, 1, PAL.ironHi);
    for (let px = 0; px < w; px++) {
      const isRed = Math.floor(px / 8) % 2 === 0;
      buf.rect(ox + px, oy + 2, 1, 7, isRed ? PAL.signRedBase : PAL.creamBase);
      buf.set(ox + px, oy + 2, isRed ? PAL.signRedHi : PAL.creamHi);
      buf.set(ox + px, oy + 8, isRed ? PAL.signRedDark : PAL.creamShade);
    }
    buf.rect(ox, oy + 9, w, 3, withAlpha(PAL.shadowHex, 0.35), true);
  }

  // --- 8. cafe_shutter_closed (0, 170, 144, 54) ---
  {
    drawAccordionGate(buf, 0, 170, 144, 54, false);
  }

  // --- 9. utility_pole (156, 168, 36, 120) ---
  {
    const ox = 156, oy = 168;
    // Concrete pole column (centered around ox + 16)
    const px = ox + 14;
    buf.rect(px, oy + 4, 6, 115, PAL.concMid);
    buf.rect(px, oy + 4, 2, 115, PAL.concHi);
    buf.rect(px + 4, oy + 4, 2, 115, PAL.concShade);
    buf.rect(px + 5, oy + 4, 1, 115, PAL.outCool);
    buf.speckle(px, oy + 4, 6, 115, PAL.concDeep, 0.14, 701);

    // Steel climbing rungs
    for (let ry = oy + 18; ry < oy + 100; ry += 12) {
      buf.rect(px - 2, ry, 2, 1, PAL.ironBase);
      buf.rect(px + 6, ry + 6, 2, 1, PAL.ironBase);
    }

    // Upper cross-arm & ceramic insulators
    buf.rect(ox + 2, oy + 10, 30, 3, PAL.ironBase);
    buf.rect(ox + 2, oy + 10, 30, 1, PAL.ironHi);
    for (const ix of [ox + 5, ox + 11, ox + 22, ox + 28]) {
      buf.rect(ix, oy + 7, 2, 3, PAL.creamBase);
      buf.set(ix, oy + 6, PAL.steelHi);
    }

    // Second lower wire bracket
    buf.rect(ox + 6, oy + 22, 22, 2, PAL.ironShade);
    for (const ix of [ox + 8, ox + 24]) {
      buf.rect(ix, oy + 20, 2, 2, PAL.zincHi);
    }

    // Classic angled Saigon alley streetlamp arm extending left
    buf.line(px, oy + 32, ox + 3, oy + 26, PAL.zincHi);
    buf.line(px, oy + 33, ox + 3, oy + 27, PAL.zincShade);
    buf.rect(ox, oy + 25, 7, 3, PAL.zincBase);
    buf.rect(ox, oy + 25, 7, 1, PAL.steelHi);
    buf.rect(ox + 1, oy + 28, 5, 1, PAL.warmGlow);

    // Pasted small faded neighborhood flyer strips (authentic detail!)
    buf.rect(px + 1, oy + 74, 4, 8, PAL.creamBase);
    buf.rect(px + 2, oy + 76, 2, 1, PAL.brickBase);
    buf.rect(px + 1, oy + 86, 4, 6, PAL.ochreHi);
    buf.rect(px + 2, oy + 88, 2, 1, PAL.shutterMid);

    // Steel transformer / junction box
    buf.rect(px - 2, oy + 52, 10, 12, PAL.zincShade);
    buf.outlineRect(px - 2, oy + 52, 10, 12, PAL.outCool);
    buf.rect(px - 1, oy + 53, 8, 9, PAL.zincMid);
    buf.rect(px, oy + 55, 6, 1, PAL.zincHi);
    buf.rect(px + 1, oy + 59, 4, 2, PAL.ironDark);

    // Base grounding collar
    buf.rect(px - 1, oy + 115, 8, 4, PAL.concDeep);
    buf.rect(px - 1, oy + 115, 8, 1, PAL.concHi);
  }

  // --- 10. Emissive Night Window Overlays ---
  // window_lit_warm_sm (200, 170, 26, 28)
  {
    const ox = 200, oy = 170;
    buf.rect(ox, oy, 26, 28, PAL.warmAmber);
    buf.rect(ox + 2, oy + 2, 22, 24, PAL.warmGlow);
    buf.rect(ox + 5, oy + 4, 16, 14, PAL.warmCore);
    // Mullion & curtain silhouette
    buf.rect(ox + 12, oy, 2, 28, "#6e4b28");
    buf.rect(ox, oy + 12, 26, 2, "#6e4b28");
    buf.rect(ox + 2, oy + 2, 4, 24, withAlpha("#9c622b", 0.6), true);
    buf.rect(ox + 20, oy + 2, 4, 24, withAlpha("#9c622b", 0.6), true);
  }

  // window_lit_warm_lg (232, 170, 32, 30)
  {
    const ox = 232, oy = 170;
    buf.rect(ox, oy, 32, 30, PAL.warmAmber);
    buf.rect(ox + 2, oy + 2, 28, 26, PAL.warmGlow);
    buf.rect(ox + 6, oy + 5, 20, 16, PAL.warmCore);
    buf.rect(ox + 15, oy, 2, 30, "#6e4b28");
    buf.rect(ox, oy + 13, 32, 2, "#6e4b28");
    buf.rect(ox + 2, oy + 2, 5, 26, withAlpha("#9c622b", 0.55), true);
    buf.rect(ox + 25, oy + 2, 5, 26, withAlpha("#9c622b", 0.55), true);
  }

  // window_lit_cool (270, 170, 26, 26) — iconic Vietnamese neon-tube home light
  {
    const ox = 270, oy = 170;
    buf.rect(ox, oy, 26, 26, PAL.coolFluoroEdge);
    buf.rect(ox + 2, oy + 2, 22, 22, PAL.coolFluoro);
    buf.rect(ox + 4, oy + 4, 18, 12, "#eefcfc");
    buf.rect(ox + 12, oy, 2, 26, "#4d787d");
    buf.rect(ox, oy + 11, 26, 2, "#4d787d");
  }

  // --- 11. skyline_distant (208, 236, 240, 48) — two-depth hazy Saigon skyline ---
  {
    const ox = 208, oy = 236, h = 48;
    // Far hazy blue-grey apartment silhouettes & distant towers
    const farBlocks: Array<[number, number, number, string]> = [
      [0, 14, 26, "#a4b1be"],
      [26, 8, 34, "#9aa7b5"],
      [60, 18, 28, "#a6b3bf"],
      [88, 6, 36, "#96a4b3"],
      [124, 15, 32, "#a2aebc"],
      [156, 10, 38, "#98a6b5"],
      [194, 16, 46, "#a0adb9"],
    ];
    for (const [bx, by, bw, col] of farBlocks) {
      buf.rect(ox + bx, oy + by, bw, h - by, col);
      buf.rect(ox + bx, oy + by, bw, 1, "#bdc8d3");
      // Tiny distant window strip dots
      for (let wx = bx + 4; wx < bx + bw - 4; wx += 6) {
        buf.set(ox + wx, oy + by + 5, "#8795a4");
        buf.set(ox + wx, oy + by + 10, "#8795a4");
      }
    }
    // Mid-distant warmer Saigon rooftops, pitched eaves, water tanks, antennas
    const midBlocks: Array<[number, number, number, string]> = [
      [8, 26, 36, "#7b8491"],
      [52, 23, 28, "#757e8c"],
      [94, 27, 42, "#7e8693"],
      [148, 22, 34, "#747d8b"],
      [194, 28, 42, "#7b8491"],
    ];
    for (const [bx, by, bw, col] of midBlocks) {
      buf.rect(ox + bx, oy + by, bw, h - by, col);
      buf.rect(ox + bx, oy + by, bw, 1, "#9aa1ad");
      if (bx % 20 === 8) {
        buf.rect(ox + bx + 3, oy + by - 3, bw - 6, 3, "#8f6a5e");
        buf.rect(ox + bx + 7, oy + by - 5, bw - 14, 2, "#a67b6d");
      }
      buf.rect(ox + bx + Math.floor(bw / 2), oy + by - 10, 1, 10, "#5c6473");
      buf.rect(ox + bx + Math.floor(bw / 2) - 3, oy + by - 8, 7, 1, "#5c6473");
    }
    // Distant tiny stainless water tank silhouettes
    buf.rect(ox + 38, oy + 4, 6, 4, "#c0cad4");
    buf.rect(ox + 168, oy + 6, 6, 4, "#c0cad4");
  }

  return buf;
}
