import { PixelBuffer, seededHash, withAlpha } from "./canvas-buffer";
import { PAL } from "./palette";

/**
 * Phase 1.2 Neighborhood Expansion Buildings Sheet (1024 x 480).
 * Replaces the generic edge townhouses with personal & cultural landmarks:
 *  - bldg_komorebi (118x178) — Japanese secondhand bookshop (木漏れ日)
 *  - bldg_tap_hoa (134x172) — Dusty-blue Vietnamese grocery (TẠP HÓA)
 *  - bldg_residence_17 (92x192) — Residence No. 17 with large study window
 *  - bldg_sua_xe (118x162) — Sage-mint motorbike repair shop (SỬA XE)
 *  - side_alley_receding (68x144) — Receding 3/4 Hẻm 18 side alley
 *  - bldg_hcmute_campus (238x228) — Turquoise glass HCMUTE landmark & entrance
 * Plus lit/unlit emissive interiors: res17_room_unlit, res17_room_lit,
 * komorebi_interior_lit, and hcmute_lit_windows.
 */

function paintCleanPlaster(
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
  for (let px = 0; px < w; px += 2) {
    const streak = seededHash(px, 0, seed + 13);
    if (streak < 0.22) {
      const len = 6 + Math.floor(seededHash(px, 3, seed + 19) * Math.min(22, h));
      for (let py = 0; py < len; py++) {
        buf.set(x + px, y + py, py < len * 0.45 ? shade : mid);
      }
    }
  }
  for (let px = 0; px < w; px++) {
    const dh = 4 + Math.floor(seededHash(px, 7, seed + 41) * 9);
    for (let py = h - dh; py < h; py++) {
      if (py >= 0) {
        buf.set(x + px, y + py, py > h - 4 ? PAL.ochreMoldDark : PAL.ochreMold);
      }
    }
  }
  buf.textureClusters(x, y + 6, w, Math.max(0, h - 18), mid, 0.12, seed + 5, 4, 2);
  buf.textureClusters(x, y + 4, w, Math.max(0, h - 22), hi, 0.08, seed + 17, 3, 2);
}

function drawSlopedZincRoof(buf: PixelBuffer, x: number, y: number, w: number, h: number, seed: number): void {
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const rib = px % 5;
      let c: string = PAL.zincBase;
      if (rib === 0) c = PAL.zincHi;
      else if (rib === 2) c = PAL.zincMid;
      else if (rib === 4) c = PAL.zincShade;
      if (py === 0) c = PAL.zincHi;
      if (py === h - 1) c = PAL.zincDeep;
      const r = seededHash(Math.floor(px / 2), Math.floor(py / 2), seed);
      if (py > h - 5 && r < 0.2) c = PAL.rustBase;
      else if (r < 0.04) c = PAL.rustDark;
      buf.set(x + px, y + py, c);
    }
  }
  buf.rect(x, y + h, w, 3, withAlpha(PAL.shadowHex, 0.42), true);
}

function drawSlateRoof(buf: PixelBuffer, x: number, y: number, w: number, h: number): void {
  // Japanese-inspired dark slate tile eave roof
  buf.rect(x, y, w, 2, "#242b33");
  buf.rect(x + 1, y, w - 2, 1, PAL.bookSlateHi);
  for (let py = 2; py < h - 2; py++) {
    const row = Math.floor(py / 4);
    const off = (row % 2) * 3;
    for (let px = 0; px < w; px++) {
      const col = (px + off) % 6;
      let c: string = PAL.bookSlate;
      if (col === 0 || col === 1) c = PAL.bookSlateHi;
      else if (col === 5) c = "#242b33";
      if (py % 4 === 3) c = "#242b33";
      buf.set(x + px, y + py, c);
    }
  }
  buf.rect(x - 1, y + h - 2, w + 2, 2, PAL.cedarDark);
  buf.rect(x - 1, y + h - 2, w + 2, 1, PAL.cedarBase);
  buf.rect(x, y + h, w, 3, withAlpha(PAL.shadowHex, 0.42), true);
}

function drawWindow(buf: PixelBuffer, x: number, y: number, w: number, h: number, style: "green" | "wood" | "barred"): void {
  buf.rect(x - 2, y - 2, w + 4, h + 4, PAL.creamShade);
  buf.rect(x - 1, y - 1, w + 2, h + 2, PAL.creamHi);
  buf.rect(x, y, w, h, PAL.outWarm);
  buf.rect(x + 1, y + 1, w - 2, h - 2, "#23222b");
  if (style === "barred") {
    buf.rect(x + 1, y + 1, w - 2, h - 2, "#2f3842");
    buf.rect(x + 2, y + 2, 5, h - 6, "#85939c");
    buf.rect(x + w - 7, y + 2, 5, h - 6, "#75838c");
    for (let bx = x + 4; bx < x + w - 2; bx += 5) {
      buf.rect(bx, y + 1, 1, h - 2, PAL.ironBase);
    }
    buf.rect(x + 1, y + Math.floor(h / 2), w - 2, 1, PAL.ironShade);
  } else {
    const sHi = style === "green" ? PAL.shutterHi : PAL.woodHi;
    const sBase = style === "green" ? PAL.shutterBase : PAL.woodBase;
    const sMid = style === "green" ? PAL.shutterMid : PAL.woodMid;
    const sDeep = style === "green" ? PAL.shutterDeep : PAL.woodDark;
    const pw = Math.floor(w / 2) - 1;
    for (const sx of [x + 1, x + w - pw - 1]) {
      buf.rect(sx, y + 1, pw, h - 2, sBase);
      buf.outlineRect(sx, y + 1, pw, h - 2, sDeep);
      for (let sy = y + 3; sy < y + h - 3; sy += 3) {
        buf.rect(sx + 1, sy, pw - 2, 1, sHi);
        buf.rect(sx + 1, sy + 1, pw - 2, 1, sMid);
      }
    }
    buf.rect(x + Math.floor(w / 2), y + 1, 1, h - 2, PAL.ironBase);
  }
  buf.rect(x - 3, y + h, w + 6, 3, PAL.creamMid);
  buf.rect(x - 3, y + h, w + 6, 1, PAL.creamHi);
  buf.rect(x - 2, y + h + 3, w + 4, 2, withAlpha(PAL.shadowHex, 0.36), true);
}

function drawBrickPatch(buf: PixelBuffer, x: number, y: number, w: number, h: number, seed: number): void {
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const dx = (px - w / 2) / (w / 2);
      const dy = (py - h / 2) / (h / 2);
      const n = (seededHash(px, py, seed) - 0.5) * 0.42;
      if (dx * dx + dy * dy + n > 0.88) continue;
      const row = Math.floor(py / 4);
      const off = (row % 2) * 4;
      if (py % 4 === 0 || (px + off) % 8 === 0) {
        buf.set(x + px, y + py, PAL.mortar);
      } else {
        const s = seededHash(Math.floor((px + off) / 8), row, seed + 5);
        buf.set(x + px, y + py, s < 0.3 ? PAL.brickDark : s < 0.7 ? PAL.brickBase : PAL.brickHi);
      }
    }
  }
}

function drawSignBoard(
  buf: PixelBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  bg: string,
  border: string,
  fg: string,
  shadow: string,
): void {
  buf.rect(x, y, w, h, PAL.woodDark);
  buf.rect(x + 1, y + 1, w - 2, h - 2, bg);
  buf.outlineRect(x + 2, y + 2, w - 4, h - 4, border);
  const tw = buf.measurePixelText(text, 1);
  buf.drawPixelText(text, x + Math.floor((w - tw) / 2), y + Math.floor((h - 5) / 2), fg, shadow, 1);
}

/**
 * Draws the detailed Residence No. 17 upstairs study room interior (54 x 42).
 * Contains: computer with recognizable code editor, keyboard, tablet, headphones,
 * coffee cup, desk lamp, Japanese study books shelf, indoor plant, backpack, and
 * gold-framed portrait placeholder (blonde hair, black attire, warm backdrop).
 * NO seal plush toy and NO explicit resident name label.
 */
function drawResidence17Room(buf: PixelBuffer, ox: number, oy: number, lit: boolean): void {
  const wallBg = lit ? PAL.roomLitWall : PAL.roomDarkWall;
  const backShadow = lit ? "#574637" : PAL.roomDarkBg;
  const floorBg = lit ? PAL.roomLitFloor : "#1f222e";

  buf.rect(ox, oy, 54, 42, backShadow);
  buf.rect(ox + 2, oy + 2, 50, 29, wallBg);
  buf.rect(ox, oy + 31, 54, 11, floorBg);

  // Subtle warm radial glow behind desk lamp when lit (clamped cleanly inside 54x42 interior!)
  if (lit) {
    for (let gy = 2; gy < 31; gy++) {
      for (let gx = 16; gx < 52; gx++) {
        const dx = (gx - 40) / 16;
        const dy = (gy - 19) / 11;
        const d2 = dx * dx + dy * dy;
        if (d2 < 0.45) buf.blend(ox + gx, oy + gy, withAlpha("#ffe9a8", 0.28));
        else if (d2 < 1.0) buf.blend(ox + gx, oy + gy, withAlpha("#ffcf70", 0.16));
      }
    }
  }

  // Hanging Japanese-language study books shelf on upper left wall
  buf.rect(ox + 4, oy + 12, 20, 2, PAL.woodDark);
  buf.rect(ox + 4, oy + 12, 20, 1, PAL.woodHi);
  const bookCols = [PAL.signRedBase, PAL.creamBase, PAL.stoolBlueBase, PAL.ochreBase, PAL.shutterBase, PAL.creamHi];
  for (let i = 0; i < 6; i++) {
    const bh = 6 + (i % 3);
    buf.rect(ox + 5 + i * 3, oy + 12 - bh, 2, bh, bookCols[i]!);
  }

  // Gold-framed portrait placeholder (12x14) — blonde hair, black attire, warm backdrop
  const px = ox + 30, py = oy + 5;
  buf.rect(px, py, 12, 14, PAL.goldShade);
  buf.rect(px + 1, py + 1, 10, 12, lit ? "#d9a982" : PAL.portraitWarmBg);
  // Subtle hair silhouette (blonde hair flowing past shoulders)
  buf.rect(px + 3, py + 2, 6, 3, lit ? PAL.portraitHairHi : PAL.portraitHair);
  buf.rect(px + 2, py + 4, 2, 6, PAL.portraitHair);
  buf.rect(px + 8, py + 4, 2, 6, PAL.portraitHairShade);
  // Face
  buf.rect(px + 4, py + 4, 4, 4, PAL.skinHi);
  buf.set(px + 5, py + 6, PAL.outWarm);
  buf.set(px + 7, py + 6, PAL.outWarm);
  // Black clothing shoulders
  buf.rect(px + 3, py + 9, 6, 4, PAL.portraitAttire);
  buf.rect(px + 4, py + 8, 4, 1, PAL.portraitAttire);
  // Frame inner rim
  buf.outlineRect(px, py, 12, 14, PAL.goldText);

  // Study desk across lower half
  buf.rect(ox + 8, oy + 26, 42, 4, PAL.woodBase);
  buf.rect(ox + 8, oy + 26, 42, 1, PAL.woodHi);
  buf.rect(ox + 10, oy + 30, 3, 12, PAL.woodDark);
  buf.rect(ox + 45, oy + 30, 3, 12, PAL.woodDark);

  // Computer monitor with recognizable mini code editor!
  const mx = ox + 15, my = oy + 15;
  buf.rect(mx, my, 18, 11, PAL.outCool);
  buf.rect(mx + 1, my + 1, 16, 9, PAL.codeBg);
  // Left file-tree sidebar
  buf.rect(mx + 1, my + 1, 3, 9, "#222938");
  // Crisp colored syntax lines
  buf.rect(mx + 5, my + 2, 6, 1, lit ? PAL.codeCyan : "#4f8394");
  buf.rect(mx + 6, my + 4, 8, 1, lit ? PAL.codeMint : "#538063");
  buf.rect(mx + 6, my + 6, 5, 1, lit ? PAL.codeGold : "#8f7948");
  buf.rect(mx + 5, my + 8, 9, 1, lit ? PAL.codeRose : "#8a5665");
  // Monitor stand
  buf.rect(mx + 7, my + 11, 4, 1, PAL.steelMid);

  // Mechanical keyboard, tablet, headphones, coffee cup on desk
  buf.rect(ox + 17, oy + 27, 10, 2, PAL.steelBase); // keyboard
  buf.rect(ox + 9, oy + 27, 6, 2, PAL.codeCyan); // tablet
  buf.rect(ox + 29, oy + 24, 3, 3, PAL.creamHi); // coffee cup
  buf.set(ox + 32, oy + 25, PAL.creamShade);
  // Headphones resting next to monitor
  buf.rect(ox + 35, oy + 22, 4, 1, PAL.outCool);
  buf.rect(ox + 34, oy + 23, 2, 3, PAL.signRedBase);
  buf.rect(ox + 38, oy + 23, 2, 3, PAL.signRedBase);

  // Warm articulated desk lamp on right
  buf.rect(ox + 44, oy + 23, 4, 3, PAL.steelShade);
  buf.line(ox + 46, oy + 23, ox + 42, oy + 17, PAL.steelHi);
  buf.rect(ox + 39, oy + 15, 6, 3, lit ? PAL.deskLampGlow : PAL.zincMid);
  if (lit) {
    buf.rect(ox + 40, oy + 18, 4, 2, PAL.warmCore);
  }

  // Backpack leaning beside left desk leg
  buf.rect(ox + 2, oy + 31, 6, 10, PAL.shutterMid);
  buf.rect(ox + 2, oy + 31, 6, 2, PAL.shutterHi);
  buf.rect(ox + 3, oy + 35, 4, 3, PAL.shutterDeep);

  // Small potted plant on windowsill bottom-right
  buf.rect(ox + 48, oy + 35, 4, 5, PAL.brickBase);
  buf.rect(ox + 47, oy + 32, 6, 3, PAL.leafBase);
  buf.set(ox + 49, oy + 31, PAL.leafHi);
}

export function buildNeighborhoodBuildingsSheet(): PixelBuffer {
  const buf = new PixelBuffer(1024, 480);

  // =========================================================================
  // 1. bldg_komorebi (0, 22, 118, 178) — Japanese bookshop (木漏れ日)
  // =========================================================================
  {
    const ox = 0, oy = 22, w = 118, h = 178;
    drawSlateRoof(buf, ox, oy, w, 18);

    // Cream plaster upper floor blended with warm cedar Japanese lower storefront
    paintCleanPlaster(buf, ox, oy + 18, w, 66, PAL.creamHi, "#e3d6be", PAL.creamMid, PAL.creamShade, 211);
    drawWindow(buf, ox + 20, oy + 30, 32, 30, "wood");
    drawWindow(buf, ox + 68, oy + 30, 32, 30, "wood");

    // Wooden signboard: "木漏れ日" (crisp custom 8x8 pixel kanji!)
    buf.rect(ox + 16, oy + 72, 86, 18, PAL.cedarDark);
    buf.rect(ox + 18, oy + 74, 82, 14, PAL.paperWarm);
    buf.outlineRect(ox + 18, oy + 74, 82, 14, PAL.cedarBase);
    buf.drawKanjiText("木漏れ日", ox + 38, oy + 77, PAL.cedarDark, undefined, 2);

    // Pitched dark-slate shop awning canopy
    drawSlateRoof(buf, ox + 2, oy + 90, w - 4, 10);

    // Cedar-paneled lower storefront
    buf.rect(ox, oy + 100, w, 78, PAL.cedarBase);
    for (let cx = ox; cx < ox + w; cx += 6) {
      buf.rect(cx, oy + 100, 1, 78, PAL.cedarDark);
      buf.rect(cx + 1, oy + 100, 1, 78, PAL.cedarHi);
    }

    // Warm interior window + wooden bookshelves visible inside
    const wx = ox + 12, wy = oy + 110, ww = 42, wh = 46;
    buf.rect(wx, wy, ww, wh, "#362519");
    buf.outlineRect(wx, wy, ww, wh, PAL.cedarDark);
    for (const sy of [wy + 14, wy + 26, wy + 38]) {
      buf.rect(wx + 2, sy, ww - 4, 2, PAL.woodBase);
      for (let bx = wx + 3; bx < wx + ww - 4; bx += 4) {
        const bCol = (bx + sy) % 3 === 0 ? PAL.creamBase : (bx % 2 === 0 ? PAL.ochreBase : PAL.signRedShade);
        buf.rect(bx, sy - 7, 3, 7, bCol);
      }
    }
    // Diagonal glass pane sheen
    buf.rect(wx + Math.floor(ww / 2), wy + 1, 2, wh - 2, PAL.cedarDark);

    // Split indigo Japanese noren curtain across doorway
    const dx = ox + 62, dy = oy + 110, dw = 44, dh = 68;
    buf.rect(dx, dy, dw, dh, "#291c14");
    for (let i = 0; i < 4; i++) {
      const nx = dx + i * 11;
      buf.rect(nx, dy, 10, 22, PAL.norenBase);
      buf.rect(nx, dy, 10, 2, PAL.norenHi);
      buf.rect(nx, dy + 20, 10, 2, PAL.norenDark);
      // Tiny white geometric kamon dot on each noren panel
      buf.rect(nx + 4, dy + 10, 2, 2, PAL.paperWarm);
    }
    // Paper lantern beside doorway
    buf.rect(ox + 56, oy + 108, 5, 10, PAL.paperWarm);
    buf.rect(ox + 56, oy + 107, 5, 1, PAL.cedarDark);
    buf.rect(ox + 56, oy + 118, 5, 1, PAL.cedarDark);

    // Small outdoor secondhand book crate at bottom left
    buf.rect(ox + 10, oy + 158, 36, 16, PAL.woodBase);
    buf.outlineRect(ox + 10, oy + 158, 36, 16, PAL.cedarDark);
    for (let bx = ox + 13; bx < ox + 42; bx += 5) {
      buf.rect(bx, oy + 152, 4, 6, bx % 2 === 0 ? PAL.paperWarm : PAL.norenBase);
    }
    buf.rect(ox, oy + h - 4, w, 4, PAL.concShade);
  }

  // =========================================================================
  // 2. bldg_tap_hoa (128, 28, 134, 172) — Dusty-blue grocery (TẠP HÓA)
  // =========================================================================
  {
    const ox = 128, oy = 28, w = 134, h = 172;
    drawSlopedZincRoof(buf, ox, oy, w, 16, 602);
    paintCleanPlaster(buf, ox, oy + 16, w, h - 16, PAL.blueHi, PAL.blueBase, PAL.blueMid, PAL.blueShade, 102);
    buf.rect(ox, oy + 16, 4, h - 16, PAL.blueHi);
    buf.rect(ox + w - 4, oy + 16, 4, h - 16, PAL.blueDeep);
    buf.rect(ox + w - 1, oy + 16, 1, h - 16, PAL.outCool);
    buf.rect(ox, oy + 74, w, 4, PAL.creamBase);
    buf.rect(ox, oy + 74, w, 1, PAL.creamHi);

    drawWindow(buf, ox + 16, oy + 28, 30, 30, "barred");
    drawWindow(buf, ox + 72, oy + 28, 30, 30, "barred");
    // Outdoor AC unit
    buf.rect(ox + 108, oy + 46, 20, 14, PAL.creamBase);
    buf.outlineRect(ox + 108, oy + 46, 20, 14, PAL.concShade);
    buf.ellipse(ox + 116, oy + 53, 5, 5, PAL.ironDark);

    drawSignBoard(buf, ox + 12, oy + 68, 110, 21, "TẠP HÓA", "#1e4b7a", PAL.goldShade, PAL.goldText, "#102842");

    for (let px = 0; px < 120; px++) {
      const isBlue = Math.floor(px / 8) % 2 === 0;
      buf.rect(ox + 7 + px, oy + 89, 1, 14, isBlue ? "#2d6ba8" : PAL.creamBase);
      buf.set(ox + 7 + px, oy + 89, isBlue ? "#5199db" : PAL.creamHi);
      buf.set(ox + 7 + px, oy + 102, isBlue ? "#1d4570" : PAL.creamShade);
    }
    const fx = ox + 10, fy = oy + 104, fw = 114, fh = 68;
    buf.rect(fx, fy, fw, fh, "#2c2824");
    buf.rect(fx + 4, fy + 6, fw - 8, 44, "#595046");
    const stockColors = [PAL.signRedBase, PAL.crateYellowHi, PAL.stoolBlueHi, PAL.creamHi, PAL.crateGreenBase, PAL.bougBase];
    for (const sy of [fy + 15, fy + 26, fy + 37, fy + 48]) {
      buf.rect(fx + 6, sy, fw - 12, 2, PAL.woodDark);
      for (let sx = fx + 8; sx < fx + fw - 10; sx += 6) {
        buf.rect(sx, sy - 6, 4, 6, stockColors[(sx + sy) % stockColors.length]!);
      }
    }
    buf.rect(fx + 22, fy + 46, 70, 18, PAL.woodBase);
    buf.rect(fx + 22, fy + 46, 70, 2, PAL.steelHi);
    buf.rect(ox, oy + h - 4, w, 4, PAL.concShade);
  }

  // =========================================================================
  // 3. bldg_residence_17 (272, 8, 92, 192) — Residence No. 17!
  // =========================================================================
  {
    const ox = 272, oy = 8, w = 92, h = 192;
    // 3/4 concrete parapet slab & rooftop lip
    buf.rect(ox, oy, w, 6, PAL.creamHi);
    buf.rect(ox, oy + 6, w, 8, PAL.concMid);
    buf.rect(ox + 4, oy + 14, w - 8, 4, PAL.peachShade);

    paintCleanPlaster(buf, ox, oy + 18, w, h - 18, PAL.peachHi, PAL.peachBase, PAL.peachMid, PAL.peachShade, 103);
    buf.rect(ox, oy + 18, 3, h - 18, PAL.peachHi);
    buf.rect(ox + w - 4, oy + 18, 4, h - 18, PAL.peachDeep);
    buf.rect(ox + w - 1, oy + 18, 1, h - 18, PAL.outWarm);

    // Panoramic recessed upstairs study window cutout (56x44 at local x=18, y=28)
    buf.rect(ox + 16, oy + 26, 60, 48, PAL.creamShade);
    buf.rect(ox + 17, oy + 27, 58, 46, PAL.creamHi);
    buf.rect(ox + 19, oy + 29, 54, 42, PAL.roomDarkBg);
    // Open side wooden shutters flanking the room window
    buf.rect(ox + 10, oy + 28, 7, 44, PAL.shutterBase);
    buf.outlineRect(ox + 10, oy + 28, 7, 44, PAL.shutterDeep);
    buf.rect(ox + 75, oy + 28, 7, 44, PAL.shutterBase);
    buf.outlineRect(ox + 75, oy + 28, 7, 44, PAL.shutterDeep);
    // Stone window sill
    buf.rect(ox + 15, oy + 72, 62, 3, PAL.creamMid);
    buf.rect(ox + 15, oy + 72, 62, 1, PAL.creamHi);

    // Small decorative horizontal molding + subtle brick patch
    buf.rect(ox, oy + 100, w, 4, PAL.creamMid);
    drawBrickPatch(buf, ox + 10, oy + 82, 16, 12, 517);

    // Small balcony planter strip beneath upper study window
    drawSlopedZincRoof(buf, ox + 10, oy + 130, 72, 9, 617);

    // Ground floor wooden entrance door + enamel house plaque "17"
    buf.rect(ox + 22, oy + 142, 40, 50, "#241914");
    buf.rect(ox + 25, oy + 145, 34, 45, PAL.woodBase);
    buf.rect(ox + 27, oy + 149, 12, 16, PAL.woodMid);
    buf.rect(ox + 45, oy + 149, 12, 16, PAL.woodMid);
    buf.rect(ox + 27, oy + 169, 12, 18, PAL.woodMid);
    buf.rect(ox + 45, oy + 169, 12, 18, PAL.woodMid);

    // Enamel plaque "17"
    buf.rect(ox + 68, oy + 148, 16, 10, "#1e4473");
    buf.outlineRect(ox + 68, oy + 148, 16, 10, PAL.creamHi);
    buf.drawPixelText("17", ox + 72, oy + 151, PAL.creamHi, undefined, 1);

    buf.rect(ox, oy + h - 4, w, 4, PAL.concShade);
  }

  // Room 17 interior states (54x42)
  drawResidence17Room(buf, 272, 220, false); // res17_room_unlit
  drawResidence17Room(buf, 334, 220, true);  // res17_room_lit

  // Komorebi warm interior glow overlay (94x66 at 400, 220) — matches bookshelves (0..42, 0..46) & doorway below noren (50..94, 22..66)
  {
    const ox = 400, oy = 220;
    buf.rect(ox, oy, 42, 46, withAlpha("#ffcf78", 0.38), true);
    buf.rect(ox + 50, oy + 22, 44, 44, withAlpha("#ffd685", 0.28), true);
  }

  // =========================================================================
  // 4. bldg_sua_xe (376, 38, 118, 162) — Sage-mint repair shop (SỬA XE)
  // =========================================================================
  {
    const ox = 376, oy = 38, w = 100, sideW = 18, h = 162;
    drawSlopedZincRoof(buf, ox, oy, w, 14, 604);
    paintCleanPlaster(buf, ox, oy + 14, w, h - 14, PAL.mintHi, PAL.mintBase, PAL.mintMid, PAL.mintShade, 104);
    buf.rect(ox + w, oy + 8, sideW, h - 8, PAL.mintDeep);
    buf.ditherRect(ox + w, oy + 12, sideW, h - 12, PAL.mintDeep, "#2c403e", "sparse");
    buf.rect(ox + w + 10, oy + 14, 3, h - 14, PAL.zincDeep);

    drawWindow(buf, ox + 24, oy + 26, 36, 28, "barred");
    drawSignBoard(buf, ox + 12, oy + 66, 76, 18, "SỬA XE", PAL.signRedBase, PAL.creamHi, PAL.creamHi, PAL.signRedDark);

    const fx = ox + 10, fy = oy + 92, fw = 80, fh = 70;
    buf.rect(fx - 2, fy - 2, fw + 4, fh + 2, PAL.creamShade);
    buf.rect(fx, fy, fw, fh, "#252930");
    for (let py = 0; py < 18; py++) {
      buf.rect(fx, fy + py, fw, 1, py % 3 === 0 ? PAL.zincHi : py % 3 === 1 ? PAL.zincBase : PAL.zincShade);
    }
    buf.rect(fx + 8, fy + 26, 32, 20, "#3b424d");
    for (let tx = fx + 12; tx < fx + 38; tx += 5) {
      buf.rect(tx, fy + 30, 2, 10, PAL.steelBase);
    }
    buf.rect(fx + 8, fy + 50, 34, 18, PAL.signRedShade);
    buf.rect(fx + 8, fy + 50, 34, 2, PAL.signRedHi);
    buf.ellipse(fx + 58, fy + 40, 8, 8, PAL.tireDark);
    buf.ellipse(fx + 58, fy + 40, 4, 4, "#252930");
    buf.ellipse(fx + 66, fy + 54, 7, 7, PAL.tireBase);
    buf.ellipse(fx + 66, fy + 54, 3, 3, "#252930");
    buf.rect(ox, oy + h - 4, w, 4, PAL.concShade);
  }

  // =========================================================================
  // 5. side_alley_receding (504, 56, 68, 144) — Receding 3/4 Hẻm 18
  // =========================================================================
  {
    const ox = 504, oy = 56, w = 68, h = 144;
    buf.rect(ox, oy, w, h, "#252b38");
    buf.rect(ox + 16, oy, 36, 24, "#6f8296");
    buf.rect(ox + 20, oy + 24, 28, 82, "#8c7f72");
    buf.rect(ox + 20, oy + 24, 28, 3, "#a89886");
    buf.rect(ox + 27, oy + 62, 14, 44, "#362d28");
    buf.rect(ox + 29, oy + 36, 10, 14, "#4a433d");
    buf.rect(ox + 31, oy + 38, 6, 10, "#e6ba73");
    for (let py = 0; py < h - 22; py++) {
      const t = py / (h - 22);
      buf.rect(ox, oy + py, Math.max(4, 18 - Math.round(t * 12)), 1, py % 8 === 0 ? "#2e2829" : "#3a3438");
      const rx = ox + w - Math.max(4, 18 - Math.round(t * 12));
      buf.rect(rx, oy + py, ox + w - rx, 1, py % 8 === 0 ? "#38353d" : "#4b454a");
    }
    for (let py = 104; py < h; py++) {
      const t = (py - 104) / (h - 104);
      buf.rect(ox, oy + py, w, 1, t < 0.35 ? "#4a4a52" : t < 0.7 ? "#63605d" : PAL.concShade);
    }
    buf.ellipse(ox + 24, oy + 106, 4, 4, "#1e222b");
    buf.ellipse(ox + 34, oy + 106, 4, 4, "#1e222b");
    buf.line(ox + 24, oy + 106, ox + 30, oy + 100, "#3b5263");
    buf.line(ox, oy + 16, ox + w - 1, oy + 22, "#191d26");
    buf.rect(ox + 24, oy + 20, 6, 7, "#8fa8ba");
    buf.rect(ox + 34, oy + 21, 5, 6, "#c9857b");
    buf.rect(ox + 6, oy + 58, 7, 2, PAL.ironBase);
    buf.rect(ox + 11, oy + 60, 4, 3, PAL.warmGlow);
  }

  // =========================================================================
  // 6. bldg_hcmute_campus (584, 0, 238, 228) — Iconic HCMUTE Landmark!
  // Turquoise glass central building, crisp white structural columns,
  // readable HCMUTE sign, campus gate, security booth, trees & parking!
  // =========================================================================
  {
    const ox = 584, oy = 0, w = 238, h = 228;

    // Slight shaded left side edge facing Hẻm 18
    buf.rect(ox, oy + 150, 12, 78, PAL.uteWhiteShade);
    buf.rect(ox + 12, oy + 150, 2, 78, PAL.outCool);

    // Tall central turquoise-glass academic building (`Tòa nhà Trung tâm`)
    const bx = ox + 28, by = oy + 14, bw = 182, bh = 148;
    // Stepped white institutional crown roof
    buf.rect(bx - 4, by - 4, bw + 8, 12, PAL.uteWhiteHi);
    buf.rect(bx - 4, by + 6, bw + 8, 3, PAL.uteWhiteMid);
    buf.rect(bx + 42, by - 10, 98, 7, PAL.uteWhiteHi);
    buf.rect(bx + 42, by - 4, 98, 2, PAL.uteWhiteShade);

    // Turquoise glass curtain wall backdrop
    buf.rect(bx, by + 8, bw, bh - 8, PAL.uteGlassBase);
    // Diagonal sunlit sky reflection sheen across turquoise glass
    for (let gy = 0; gy < bh - 12; gy++) {
      const band1 = gy + 30;
      const band2 = gy + 110;
      if (band1 < bw - 10) buf.rect(bx + band1, by + 8 + gy, 10, 1, PAL.uteGlassBright);
      if (band2 < bw - 6) buf.rect(bx + band2, by + 8 + gy, 6, 1, PAL.uteGlassHi);
    }

    // Horizontal white concrete floor slabs (5 stories!)
    for (let fy = by + 30; fy < by + bh; fy += 24) {
      buf.rect(bx - 2, fy, bw + 4, 5, PAL.uteWhiteBase);
      buf.rect(bx - 2, fy, bw + 4, 1, PAL.uteWhiteHi);
      buf.rect(bx - 2, fy + 4, bw + 4, 1, PAL.uteWhiteShade);
    }

    // Bold white vertical structural columns & mullions
    const colPositions = [bx, bx + 28, bx + 62, bx + 90, bx + 118, bx + 150, bx + bw - 6];
    for (const cx of colPositions) {
      buf.rect(cx, by + 8, 6, bh - 8, PAL.uteWhiteBase);
      buf.rect(cx, by + 8, 2, bh - 8, PAL.uteWhiteHi);
      buf.rect(cx + 5, by + 8, 1, bh - 8, PAL.uteWhiteShade);
    }

    // Dark recessed glass bays between columns for depth
    for (let row = 0; row < 4; row++) {
      const wy = by + 12 + row * 24;
      for (let i = 0; i < colPositions.length - 1; i++) {
        const lx = colPositions[i]! + 8;
        const rx = colPositions[i + 1]! - 2;
        buf.rect(lx, wy + 12, rx - lx, 5, PAL.uteGlassShade);
      }
    }

    // Institutional navy sign band mounted prominently on the central building: "HCMUTE"
    buf.rect(bx + 54, by + 36, 74, 16, PAL.uteNavy);
    buf.outlineRect(bx + 54, by + 36, 74, 16, PAL.uteWhiteHi);
    const label = "HCMUTE";
    const lw = buf.measurePixelText(label, 2);
    buf.drawPixelText(label, bx + 54 + Math.floor((74 - lw) / 2), by + 42, PAL.uteWhiteHi, "#0d2242", 2);

    // Campus forecourt / stone paved courtyard base (y=158..228)
    buf.rect(ox, oy + 158, w, 70, PAL.uteWhiteMid);
    for (let px = ox; px < ox + w; px += 12) {
      buf.rect(px, oy + 158, 1, 70, PAL.uteWhiteShade);
    }

    // Low white-and-navy campus perimeter fence wall left & right of main entrance
    buf.rect(ox + 2, oy + 178, 66, 46, PAL.uteWhiteBase);
    buf.rect(ox + 2, oy + 178, 66, 3, PAL.uteWhiteHi);
    buf.rect(ox + 2, oy + 206, 66, 18, PAL.uteNavy);
    // Decorative metal fence pickets
    for (let fx = ox + 10; fx < ox + 64; fx += 6) {
      buf.rect(fx, oy + 168, 2, 12, PAL.uteNavy);
    }

    // Right perimeter wall bordering student bike/motorbike parking bay
    buf.rect(ox + 170, oy + 186, 66, 38, PAL.uteWhiteBase);
    buf.rect(ox + 170, oy + 186, 66, 3, PAL.uteWhiteHi);
    buf.rect(ox + 170, oy + 208, 66, 16, PAL.uteWhiteShade);
    // Parking bay concrete slab
    buf.rect(ox + 168, oy + 210, 70, 18, PAL.concMid);
    buf.rect(ox + 168, oy + 210, 70, 2, PAL.concHi);

    // Lush landscaped campus planters & trees framing entrance
    for (const [tx, ty] of [[ox + 22, oy + 166], [ox + 54, oy + 172], [ox + 186, oy + 168], [ox + 216, oy + 172]] as const) {
      buf.rect(tx - 2, ty + 4, 4, 14, PAL.woodDark);
      buf.ellipse(tx, ty, 11, 8, PAL.leafDark);
      buf.ellipse(tx - 1, ty - 2, 9, 6, PAL.leafBase);
      buf.ellipse(tx - 3, ty - 4, 5, 3, PAL.leafHi);
    }

    // Main Campus Entrance Arch / Lintel (`CỔNG TRƯỜNG HCMUTE`)
    const gx = ox + 72, gy = oy + 148, gw = 92;
    // Left & right monumental white gate pillars
    buf.rect(gx, gy + 14, 14, 66, PAL.uteWhiteBase);
    buf.rect(gx, gy + 14, 4, 66, PAL.uteWhiteHi);
    buf.rect(gx + 12, gy + 14, 2, 66, PAL.uteWhiteShade);
    buf.rect(gx + gw - 14, gy + 14, 14, 66, PAL.uteWhiteBase);
    buf.rect(gx + gw - 14, gy + 14, 4, 66, PAL.uteWhiteHi);
    buf.rect(gx + gw - 2, gy + 14, 2, 66, PAL.uteWhiteShade);
    // Overhead navy & white arch beam
    buf.rect(gx - 6, gy, gw + 12, 16, PAL.uteNavy);
    buf.rect(gx - 6, gy, gw + 12, 3, PAL.uteWhiteHi);
    buf.outlineRect(gx - 6, gy, gw + 12, 16, PAL.uteWhiteBase);
    const gateTxt = "HCMUTE";
    const gtw = buf.measurePixelText(gateTxt, 2);
    buf.drawPixelText(gateTxt, gx + Math.floor((gw - gtw) / 2), gy + 6, PAL.uteWhiteHi, "#0d2242", 2);

    // Wide open stone student entrance pathway
    buf.rect(gx + 14, gy + 16, gw - 28, 64, PAL.concBase);
    buf.rect(gx + 14, gy + 16, gw - 28, 12, "#2f4a52"); // receding shady inner plaza
    for (let py = gy + 28; py < gy + 80; py += 8) {
      buf.rect(gx + 16, py, gw - 32, 1, PAL.concShade);
    }

    // Security booth on left side of gate entrance
    const sbx = ox + 42, sby = oy + 186;
    buf.rect(sbx, sby, 24, 34, PAL.uteWhiteBase);
    buf.outlineRect(sbx, sby, 24, 34, PAL.uteWhiteShade);
    buf.rect(sbx - 2, sby - 2, 28, 4, PAL.uteNavy);
    buf.rect(sbx + 3, sby + 6, 18, 12, PAL.uteGlassBright);
    buf.outlineRect(sbx + 3, sby + 6, 18, 12, PAL.uteNavy);

    // Clean curb base
    buf.rect(ox, oy + h - 4, w, 4, PAL.concShade);
  }

  // HCMUTE night emissive glass overlay (182x120 at 584, 240)
  // Aligned strictly inside exact column gaps of bldg_hcmute_campus (bx=28, by=14):
  // colPositions relative to bx: [0, 28, 62, 90, 118, 150, 176]
  // Row slabs at by + 30, +54, +78, +102, +126 -> glass heights: row0 [8..30], row1 [35..54], row2 [59..78], row3 [83..102], row4 [107..126]
  // Skipping the HCMUTE navy sign band [x: 54..128, y: 36..52]
  {
    const ox = 584, oy = 240;
    const bays: Array<[number, number, number, number, boolean]> = [
      // Row 0 (top story, y=10..27)
      [8, 10, 18, 17, true],
      [69, 10, 19, 17, true],
      [125, 10, 23, 17, false],
      // Row 1 (y=36..52 — only outer columns, clear of HCMUTE sign!)
      [8, 36, 18, 16, false],
      [157, 36, 17, 16, true],
      // Row 2 (y=60..76)
      [35, 60, 25, 16, true],
      [97, 60, 19, 16, true],
      [125, 60, 23, 16, false],
      // Row 3 (y=84..100)
      [8, 84, 18, 16, true],
      [69, 84, 19, 16, false],
      [157, 84, 17, 16, true],
    ];
    for (const [bx, by, bw, bh, warm] of bays) {
      buf.rect(ox + bx, oy + by, bw, bh, warm ? "#ffd88a" : "#9af0ee");
      buf.rect(ox + bx + 2, oy + by + 2, bw - 4, bh - 4, warm ? "#fff3cc" : "#e3fcfc");
    }
  }

  return buf;
}
