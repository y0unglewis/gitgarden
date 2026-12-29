import { PixelBuffer, seededHash, withAlpha } from "./canvas-buffer";
import { PAL } from "./palette";

/**
 * Phase 1.1 Neighborhood Expansion Buildings Sprite Sheet (1024 x 448).
 * Six visually distinct Southern Vietnamese buildings + receding side alley (`Hẻm 18`),
 * crafted with true 3/4 top-down depth: visible pitched rooftops, shaded side walls,
 * recessed entrances, layered balconies with laundry & bougainvillea, and varied heights.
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

  // Subtle vertical rain streaks from eaves
  for (let px = 0; px < w; px += 2) {
    const streak = seededHash(px, 0, seed + 13);
    if (streak < 0.24) {
      const len = 6 + Math.floor(seededHash(px, 3, seed + 19) * Math.min(24, h));
      for (let py = 0; py < len; py++) {
        buf.set(x + px, y + py, py < len * 0.45 ? shade : mid);
      }
    }
  }

  // Rising humidity tint along lower base
  for (let px = 0; px < w; px++) {
    const dh = 4 + Math.floor(seededHash(px, 7, seed + 41) * 9);
    for (let py = h - dh; py < h; py++) {
      if (py >= 0) {
        buf.set(x + px, y + py, py > h - 4 ? PAL.ochreMoldDark : PAL.ochreMold);
      }
    }
  }

  // Intentional smooth texture clusters (zero TV static!)
  buf.textureClusters(x, y + 6, w, Math.max(0, h - 18), mid, 0.13, seed + 5, 4, 2);
  buf.textureClusters(x, y + 4, w, Math.max(0, h - 22), hi, 0.08, seed + 17, 3, 2);
}

function drawTerracottaRoof(buf: PixelBuffer, x: number, y: number, w: number, h: number): void {
  // 3/4 sloped clay tile roof visible above facade
  buf.rect(x, y, w, 2, PAL.roofShade);
  buf.rect(x + 1, y, w - 2, 1, PAL.roofHi);
  for (let py = 2; py < h - 2; py++) {
    const row = Math.floor(py / 4);
    const offset = (row % 2) * 3;
    for (let px = 0; px < w; px++) {
      const col = (px + offset) % 6;
      let c: string = PAL.roofBase;
      if (col === 0 || col === 1) c = PAL.roofHi;
      else if (col === 4) c = PAL.roofMid;
      else if (col === 5) c = PAL.roofShade;
      if (py % 4 === 3) c = PAL.roofShade;
      buf.set(x + px, y + py, c);
    }
  }
  // Eave overhang edge + cast shadow onto upper wall
  buf.rect(x - 1, y + h - 2, w + 2, 2, PAL.roofMid);
  buf.rect(x - 1, y + h - 2, w + 2, 1, PAL.roofHi);
  buf.rect(x, y + h, w, 3, withAlpha(PAL.shadowHex, 0.42), true);
}

function drawSlopedZincRoof(buf: PixelBuffer, x: number, y: number, w: number, h: number, seed: number): void {
  // 3/4 angled corrugated galvanized roof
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
      if (py > h - 5 && r < 0.22) c = PAL.rustBase;
      else if (r < 0.05) c = PAL.rustDark;
      buf.set(x + px, y + py, c);
    }
  }
  buf.rect(x, y + h, w, 3, withAlpha(PAL.shadowHex, 0.42), true);
}

function drawWindow(buf: PixelBuffer, x: number, y: number, w: number, h: number, style: "green" | "wood" | "barred"): void {
  buf.rect(x - 2, y - 2, w + 4, h + 4, PAL.creamShade);
  buf.rect(x - 1, y - 1, w + 2, h + 2, PAL.creamHi);
  buf.rect(x, y, w, h, PAL.outWarm);
  buf.rect(x + 1, y + 1, w - 2, h - 2, "#23222b");

  if (style === "barred") {
    buf.rect(x + 1, y + 1, w - 2, h - 2, "#2f3842");
    // Soft drawn curtain peek
    buf.rect(x + 2, y + 2, 5, h - 6, "#85939c");
    buf.rect(x + w - 7, y + 2, 5, h - 6, "#75838c");
    // Steel security bars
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

function drawBalcony(buf: PixelBuffer, x: number, y: number, w: number, h: number, withLaundry = false): void {
  // Slab floor + cast shadow
  buf.rect(x - 2, y + h - 3, w + 4, 4, PAL.creamBase);
  buf.rect(x - 2, y + h - 3, w + 4, 1, PAL.creamHi);
  buf.rect(x - 2, y + h, w + 4, 1, PAL.creamShade);
  buf.rect(x, y + h + 1, w, 4, withAlpha(PAL.shadowHex, 0.4), true);

  // Railing bars
  buf.rect(x, y, w, 1, PAL.outCool);
  buf.rect(x, y + 1, w, 1, PAL.ironHi);
  buf.rect(x, y + h - 4, w, 1, PAL.ironShade);
  for (let px = x + 1; px < x + w - 1; px += 6) {
    buf.rect(px, y + 1, 1, h - 5, PAL.ironBase);
    buf.set(px, y + 2, PAL.ironHi);
  }
  buf.rect(x, y, 1, h - 3, PAL.outCool);
  buf.rect(x + w - 1, y, 1, h - 3, PAL.outCool);

  if (withLaundry) {
    // Classic Saigon balcony clothesline with shirts & towel
    buf.line(x + 4, y - 8, x + w - 4, y - 7, PAL.concDeep);
    // White t-shirt
    buf.rect(x + 12, y - 7, 10, 9, PAL.creamHi);
    buf.rect(x + 10, y - 7, 14, 3, PAL.creamHi);
    buf.rect(x + 12, y + 1, 10, 1, PAL.creamShade);
    // Faded blue polo
    buf.rect(x + 30, y - 6, 10, 10, "#7d9db8");
    buf.rect(x + 28, y - 6, 14, 3, "#a2bfd6");
    buf.rect(x + 30, y + 3, 10, 1, "#56738c");
    // Terracotta towel
    buf.rect(x + 48, y - 6, 8, 12, "#d47366");
    buf.rect(x + 48, y - 6, 8, 2, "#eba499");
    buf.rect(x + 48, y + 4, 8, 2, "#9e483d");
  }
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

function drawVineBougainvillea(buf: PixelBuffer, x: number, y: number, w: number, h: number, seed: number): void {
  for (let i = 0; i < w; i += 4) {
    const droop = 4 + Math.floor(seededHash(i, 1, seed) * Math.max(4, h - 4));
    for (let dy = 0; dy < droop; dy += 2) {
      buf.ellipse(x + i, y + dy, 3, 2, dy === 0 ? PAL.leafHi : PAL.leafBase);
      if (seededHash(i, dy, seed + 9) < 0.48) {
        buf.rect(x + i - 1, y + dy, 2, 2, PAL.bougBase);
        buf.set(x + i - 1, y + dy, PAL.bougHi);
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

export function buildNeighborhoodBuildingsSheet(): PixelBuffer {
  const buf = new PixelBuffer(1024, 448);

  // =========================================================================
  // 1. bldg_residence_left (0, 0, 124, 200) — Tall 3-story ochre residence
  // =========================================================================
  {
    const ox = 0, oy = 0, w = 124, h = 200;
    // Sloped 3/4 terracotta tile roof
    drawTerracottaRoof(buf, ox, oy + 2, w, 18);

    // Main ochre plaster body (3 stories)
    paintCleanPlaster(buf, ox, oy + 20, w, h - 20, PAL.ochreHi, PAL.ochreBase, PAL.ochreMid, PAL.ochreShade, 101);
    buf.rect(ox, oy + 20, 5, h - 20, PAL.ochreHi);
    buf.rect(ox + w - 5, oy + 20, 5, h - 20, PAL.ochreShade);
    buf.rect(ox + w - 1, oy + 20, 1, h - 20, PAL.outWarm);

    // Horizontal story molding bands
    buf.rect(ox, oy + 76, w, 4, PAL.creamMid);
    buf.rect(ox, oy + 76, w, 1, PAL.creamHi);
    buf.rect(ox, oy + 132, w, 4, PAL.creamMid);
    buf.rect(ox, oy + 132, w, 1, PAL.creamHi);

    // 3rd floor twin shutter windows + bougainvillea balcony
    drawWindow(buf, ox + 18, oy + 32, 28, 30, "green");
    drawWindow(buf, ox + 74, oy + 32, 28, 30, "green");
    drawBalcony(buf, ox + 12, oy + 60, 98, 16, false);
    drawVineBougainvillea(buf, ox + 82, oy + 62, 26, 18, 301);

    // 2nd floor balcony with hanging laundry!
    drawWindow(buf, ox + 22, oy + 88, 28, 32, "wood");
    drawWindow(buf, ox + 72, oy + 88, 28, 32, "wood");
    drawBalcony(buf, ox + 12, oy + 116, 98, 16, true);

    // Ground floor corrugated eave, recessed doorway & house number "42"
    drawSlopedZincRoof(buf, ox + 6, oy + 138, 112, 10, 401);
    buf.rect(ox + 28, oy + 150, 56, 50, "#241d19");
    buf.rect(ox + 34, oy + 154, 44, 44, "#3b2f27");
    buf.rect(ox + 38, oy + 158, 36, 36, PAL.woodMid);
    buf.rect(ox + 55, oy + 158, 2, 36, PAL.woodDark);
    // Folded teal accordion doors on sides
    for (const gx of [ox + 28, ox + 76]) {
      buf.rect(gx, oy + 150, 8, 50, PAL.shutterMid);
      buf.rect(gx + 2, oy + 150, 2, 50, PAL.shutterHi);
      buf.rect(gx + 6, oy + 150, 2, 50, PAL.shutterDeep);
    }
    // House plaque & electric meter
    buf.rect(ox + 92, oy + 156, 18, 9, "#1e4473");
    buf.outlineRect(ox + 92, oy + 156, 18, 9, PAL.creamHi);
    buf.drawPixelText("42", ox + 96, oy + 158, PAL.creamHi, undefined, 1);
    buf.rect(ox + 96, oy + 172, 10, 14, PAL.zincMid);
    buf.outlineRect(ox + 96, oy + 172, 10, 14, PAL.outCool);
    buf.rect(ox + 98, oy + 174, 6, 4, "#242b33");
    drawBrickPatch(buf, ox + 8, oy + 172, 16, 16, 501);
    buf.rect(ox, oy + h - 4, w, 4, PAL.concShade);
    buf.rect(ox, oy + h - 4, w, 1, PAL.concHi);
  }

  // =========================================================================
  // 2. bldg_tap_hoa (136, 28, 148, 172) — Dusty-blue 2-story grocery (`TẠP HÓA`)
  // =========================================================================
  {
    const ox = 136, oy = 28, w = 148, h = 172;
    // 3/4 sloped corrugated roof
    drawSlopedZincRoof(buf, ox, oy, w, 16, 602);
    paintCleanPlaster(buf, ox, oy + 16, w, h - 16, PAL.blueHi, PAL.blueBase, PAL.blueMid, PAL.blueShade, 102);
    buf.rect(ox, oy + 16, 4, h - 16, PAL.blueHi);
    buf.rect(ox + w - 4, oy + 16, 4, h - 16, PAL.blueDeep);
    buf.rect(ox + w - 1, oy + 16, 1, h - 16, PAL.outCool);

    // Cream trim band
    buf.rect(ox, oy + 76, w, 4, PAL.creamBase);
    buf.rect(ox, oy + 76, w, 1, PAL.creamHi);

    // Upstairs twin barred windows + tiny AC condenser unit
    drawWindow(buf, ox + 20, oy + 28, 30, 30, "barred");
    drawWindow(buf, ox + 84, oy + 28, 30, 30, "barred");
    // Vintage outdoor AC unit
    buf.rect(ox + 122, oy + 46, 20, 14, PAL.creamBase);
    buf.outlineRect(ox + 122, oy + 46, 20, 14, PAL.concShade);
    buf.ellipse(ox + 130, oy + 53, 5, 5, PAL.ironDark);
    buf.rect(ox + 129, oy + 49, 2, 8, PAL.concMid);

    // Hand-painted blue & gold signboard: "TẠP HÓA"
    drawSignBoard(buf, ox + 18, oy + 70, 112, 21, "TẠP HÓA", "#1e4b7a", PAL.goldShade, PAL.goldText, "#102842");

    // Blue-and-white striped shop awning
    for (let px = 0; px < 132; px++) {
      const isBlue = Math.floor(px / 8) % 2 === 0;
      buf.rect(ox + 8 + px, oy + 91, 1, 14, isBlue ? "#2d6ba8" : PAL.creamBase);
      buf.set(ox + 8 + px, oy + 91, isBlue ? "#5199db" : PAL.creamHi);
      buf.set(ox + 8 + px, oy + 104, isBlue ? "#1d4570" : PAL.creamShade);
    }
    buf.rect(ox + 8, oy + 105, 132, 3, withAlpha(PAL.shadowHex, 0.35), true);

    // Open grocery shopfront teeming with shelves, snack packets, jars & bottles
    const fx = ox + 12, fy = oy + 108, fw = 124, fh = 64;
    buf.rect(fx, fy, fw, fh, "#2c2824");
    buf.rect(fx + 4, fy + 6, fw - 8, 42, "#595046");
    // Colorful stocked shelves
    const stockColors = [PAL.signRedBase, PAL.crateYellowHi, PAL.stoolBlueHi, PAL.creamHi, PAL.crateGreenBase, PAL.bougBase];
    for (const sy of [fy + 14, fy + 25, fy + 36, fy + 47]) {
      buf.rect(fx + 6, sy, fw - 12, 2, PAL.woodDark);
      for (let sx = fx + 8; sx < fx + fw - 12; sx += 6) {
        const col = stockColors[(sx + sy) % stockColors.length]!;
        buf.rect(sx, sy - 6, 4, 6, col);
        buf.set(sx, sy - 6, PAL.creamHi);
      }
    }
    // Hanging colorful snack strips from awning edges
    for (let hx = fx + 6; hx <= fx + 18; hx += 6) {
      for (let hy = fy; hy < fy + 26; hy += 6) {
        buf.rect(hx, hy, 4, 5, stockColors[(hx + hy) % stockColors.length]!);
      }
    }
    // Tiled step & wooden front display counter
    buf.rect(fx + 28, fy + 44, 68, 16, PAL.woodBase);
    buf.rect(fx + 28, fy + 44, 68, 2, PAL.steelHi);
    buf.rect(fx + 28, fy + 58, 68, 2, PAL.woodDark);
    buf.rect(ox, oy + h - 4, w, 4, PAL.concShade);
    buf.rect(ox, oy + h - 4, w, 1, PAL.concHi);
  }

  // =========================================================================
  // 3. bldg_infill_banhmi (296, 12, 72, 188) — Narrow peach-terracotta infill house
  // =========================================================================
  {
    const ox = 296, oy = 12, w = 72, h = 188;
    // 3/4 concrete parapet slab with recessed roof depth
    buf.rect(ox, oy, w, 6, PAL.creamHi);
    buf.rect(ox, oy + 6, w, 8, PAL.concMid);
    buf.rect(ox + 4, oy + 14, w - 8, 4, PAL.peachShade);
    paintCleanPlaster(buf, ox, oy + 18, w, h - 18, PAL.peachHi, PAL.peachBase, PAL.peachMid, PAL.peachShade, 103);
    buf.rect(ox, oy + 18, 3, h - 18, PAL.peachHi);
    buf.rect(ox + w - 4, oy + 18, 4, h - 18, PAL.peachDeep);
    buf.rect(ox + w - 1, oy + 18, 1, h - 18, PAL.outWarm);

    // Tall narrow shuttered windows on 2 levels
    drawWindow(buf, ox + 20, oy + 32, 30, 32, "green");
    drawWindow(buf, ox + 20, oy + 84, 30, 32, "green");
    drawBalcony(buf, ox + 10, oy + 108, 52, 14, false);
    drawBrickPatch(buf, ox + 6, oy + 62, 16, 14, 503);

    // Small awning & recessed wooden door
    drawSlopedZincRoof(buf, ox + 8, oy + 128, 56, 8, 603);
    buf.rect(ox + 18, oy + 138, 36, 50, "#241914");
    buf.rect(ox + 22, oy + 142, 28, 44, PAL.woodBase);
    buf.rect(ox + 24, oy + 146, 10, 14, PAL.woodMid);
    buf.rect(ox + 38, oy + 146, 10, 14, PAL.woodMid);
    buf.rect(ox + 24, oy + 164, 10, 16, PAL.woodMid);
    buf.rect(ox + 38, oy + 164, 10, 16, PAL.woodMid);
    buf.rect(ox, oy + h - 4, w, 4, PAL.concShade);
  }

  // =========================================================================
  // 4. bldg_sua_xe (380, 38, 134, 162) — Sage-mint repair shop (`SỬA XE`) + shaded right side wall!
  // =========================================================================
  {
    const ox = 380, oy = 38, w = 114, sideW = 20, h = 162;
    // 3/4 sloped corrugated roof
    drawSlopedZincRoof(buf, ox, oy, w, 14, 604);
    paintCleanPlaster(buf, ox, oy + 14, w, h - 14, PAL.mintHi, PAL.mintBase, PAL.mintMid, PAL.mintShade, 104);

    // Visible 3/4 SHADED RIGHT SIDE WALL receding into `Hẻm 18`!
    buf.rect(ox + w, oy + 8, sideW, h - 8, PAL.mintDeep);
    buf.ditherRect(ox + w, oy + 12, sideW, h - 12, PAL.mintDeep, "#2c403e", "sparse");
    // Side wall vertical drainpipe & tiny air vent
    buf.rect(ox + w + 12, oy + 14, 3, h - 14, PAL.zincDeep);
    buf.rect(ox + w + 4, oy + 38, 6, 8, "#1e2a2c");

    // Upstairs small barred window + sign
    drawWindow(buf, ox + 28, oy + 26, 36, 28, "barred");
    drawSignBoard(buf, ox + 16, oy + 66, 82, 18, "SỬA XE", PAL.signRedBase, PAL.creamHi, PAL.creamHi, PAL.signRedDark);

    // Open mechanic bay with half-raised rolling steel shutter
    const fx = ox + 12, fy = oy + 92, fw = 90, fh = 70;
    buf.rect(fx - 2, fy - 2, fw + 4, fh + 2, PAL.creamShade);
    buf.rect(fx, fy, fw, fh, "#252930");
    // Half-raised corrugated shutter at top
    for (let py = 0; py < 18; py++) {
      buf.rect(fx, fy + py, fw, 1, py % 3 === 0 ? PAL.zincHi : py % 3 === 1 ? PAL.zincBase : PAL.zincShade);
    }
    buf.rect(fx, fy + 18, fw, 3, withAlpha(PAL.shadowHex, 0.55), true);
    // Interior pegboard with hanging wrenches/tools
    buf.rect(fx + 10, fy + 26, 36, 20, "#3b424d");
    for (let tx = fx + 14; tx < fx + 44; tx += 5) {
      buf.rect(tx, fy + 30, 2, 10, PAL.steelBase);
      buf.set(tx, fy + 29, PAL.steelHi);
    }
    // Red workbench + hanging spare tires
    buf.rect(fx + 10, fy + 50, 38, 18, PAL.signRedShade);
    buf.rect(fx + 10, fy + 50, 38, 2, PAL.signRedHi);
    buf.ellipse(fx + 66, fy + 40, 8, 8, PAL.tireDark);
    buf.ellipse(fx + 66, fy + 40, 4, 4, "#252930");
    buf.ellipse(fx + 76, fy + 54, 7, 7, PAL.tireBase);
    buf.ellipse(fx + 76, fy + 54, 3, 3, "#252930");
    buf.rect(ox, oy + h - 4, w, 4, PAL.concShade);
  }

  // =========================================================================
  // 5. side_alley_receding (528, 56, 76, 144) — True 3/4 receding `Hẻm 18`!
  // =========================================================================
  {
    const ox = 528, oy = 56, w = 76, h = 144;
    // Cool deep shaded interior alley backdrop (sky peek above distant archway)
    buf.rect(ox, oy, w, h, "#252b38");
    // Distant sky slit peeking between far alley buildings
    buf.rect(ox + 18, oy, 40, 24, "#6f8296");
    // Distant sunlit pastel house wall inside the back of Hẻm 18
    buf.rect(ox + 22, oy + 24, 32, 82, "#8c7f72");
    buf.rect(ox + 22, oy + 24, 32, 3, "#a89886");
    // Distant arched doorway & lit window inside alley
    buf.rect(ox + 30, oy + 62, 16, 44, "#362d28");
    buf.rect(ox + 32, oy + 36, 12, 14, "#4a433d");
    buf.rect(ox + 34, oy + 38, 8, 10, "#e6ba73"); // tiny distant warm window glow

    // Perspective tapering brick/plaster side walls receding inward
    for (let py = 0; py < h - 22; py++) {
      const t = py / (h - 22);
      const inset = Math.round(22 * (1 - t * 0.15));
      // Left inner shadowed brick wall
      buf.rect(ox, oy + py, Math.max(4, 22 - Math.round(t * 14)), 1, py % 8 === 0 ? "#2e2829" : "#3a3438");
      // Right inner slightly warmer wall
      const rx = ox + w - Math.max(4, inset - Math.round(t * 12));
      buf.rect(rx, oy + py, ox + w - rx, 1, py % 8 === 0 ? "#38353d" : "#4b454a");
    }

    // Receding alley concrete floor expanding toward foreground
    for (let py = 104; py < h; py++) {
      const t = (py - 104) / (h - 104);
      const base = t < 0.35 ? "#4a4a52" : t < 0.7 ? "#63605d" : PAL.concShade;
      buf.rect(ox, oy + py, w, 1, base);
      if (py % 9 === 0) {
        buf.rect(ox + 10, oy + py, w - 20, 1, "#3b383d");
      }
    }

    // Tiny distant parked bicycle silhouette inside alley
    buf.ellipse(ox + 26, oy + 106, 4, 4, "#1e222b");
    buf.ellipse(ox + 36, oy + 106, 4, 4, "#1e222b");
    buf.line(ox + 26, oy + 106, ox + 32, oy + 100, "#3b5263");
    buf.line(ox + 32, oy + 100, ox + 36, oy + 106, "#3b5263");

    // Overhead sagging wires & laundry line across Hẻm 18
    buf.line(ox, oy + 16, ox + w - 1, oy + 22, "#191d26");
    buf.line(ox, oy + 26, ox + w - 1, oy + 28, "#29303d");
    buf.rect(ox + 26, oy + 27, 6, 8, "#8fa8ba");
    buf.rect(ox + 38, oy + 28, 5, 7, "#c9857b");
    // Alley lamp bracket on left inner wall
    buf.rect(ox + 6, oy + 58, 8, 2, PAL.ironBase);
    buf.rect(ox + 12, oy + 60, 4, 3, PAL.warmGlow);
  }

  // =========================================================================
  // 6. bldg_corner_right (620, 0, 124, 204) — Tall 3-story butter-cream corner residence
  // =========================================================================
  {
    const ox = 620, oy = 0, sideW = 16, w = 108, h = 204;
    // Left shaded corner wall facing `Hẻm 18`!
    buf.rect(ox, oy + 16, sideW, h - 16, PAL.creamShade);
    buf.textureClusters(ox, oy + 20, sideW, h - 24, PAL.creamDeep, 0.16, 701, 3, 2);
    // Corner seam
    buf.rect(ox + sideW - 1, oy + 16, 1, h - 16, PAL.outWarm);

    // Classic blue-white enamel alley sign mounted on corner wall: "18"
    buf.rect(ox + 1, oy + 132, 14, 10, "#1e4473");
    buf.outlineRect(ox + 1, oy + 132, 14, 10, PAL.creamHi);
    buf.drawPixelText("18", ox + 4, oy + 135, PAL.creamHi, undefined, 1);

    // Main butter-cream front facade + pitched terracotta roof
    drawTerracottaRoof(buf, ox + sideW, oy + 2, w, 18);
    paintCleanPlaster(buf, ox + sideW, oy + 20, w, h - 20, PAL.creamHi, "#e3d3b1", PAL.creamMid, PAL.creamShade, 106);

    // Layered moldings
    buf.rect(ox + sideW, oy + 76, w, 4, PAL.ochreMid);
    buf.rect(ox + sideW, oy + 134, w, 4, PAL.ochreMid);

    // Upper floor shutters + layered bougainvillea balcony
    drawWindow(buf, ox + sideW + 18, oy + 32, 28, 30, "wood");
    drawWindow(buf, ox + sideW + 62, oy + 32, 28, 30, "wood");
    drawBalcony(buf, ox + sideW + 10, oy + 60, 88, 16, false);
    drawVineBougainvillea(buf, ox + sideW + 14, oy + 62, 34, 16, 306);

    // 2nd floor laundry balcony
    drawWindow(buf, ox + sideW + 18, oy + 88, 28, 32, "green");
    drawWindow(buf, ox + sideW + 62, oy + 88, 28, 32, "green");
    drawBalcony(buf, ox + sideW + 10, oy + 118, 88, 16, true);

    // Ground floor green folding metal accordion doors
    drawSlopedZincRoof(buf, ox + sideW + 6, oy + 140, 96, 10, 606);
    buf.rect(ox + sideW + 16, oy + 152, 76, 52, "#241d1a");
    for (let gx = ox + sideW + 16; gx < ox + sideW + 92; gx += 4) {
      buf.rect(gx, oy + 152, 1, 52, PAL.shutterHi);
      buf.rect(gx + 1, oy + 152, 2, 52, PAL.shutterBase);
      buf.rect(gx + 3, oy + 152, 1, 52, PAL.shutterDeep);
    }
    buf.rect(ox + sideW + 16, oy + 172, 76, 2, PAL.ironShade);
    buf.rect(ox, oy + h - 4, sideW + w, 4, PAL.concShade);
  }

  // =========================================================================
  // 7. bldg_edge_right (760, 26, 98, 174) — Soft sage-grey edge townhouse
  // =========================================================================
  {
    const ox = 760, oy = 26, w = 98, h = 174;
    drawSlopedZincRoof(buf, ox, oy, w, 14, 607);
    paintCleanPlaster(buf, ox, oy + 14, w, h - 14, PAL.sageHi, PAL.sageBase, PAL.sageMid, PAL.sageShade, 107);
    buf.rect(ox, oy + 14, 3, h - 14, PAL.sageHi);
    buf.rect(ox + w - 4, oy + 14, 4, h - 14, PAL.sageDeep);

    drawWindow(buf, ox + 24, oy + 32, 34, 30, "barred");
    // Concrete vent louver
    buf.rect(ox + 68, oy + 36, 16, 16, PAL.creamShade);
    for (let vy = oy + 38; vy < oy + 51; vy += 3) {
      buf.rect(ox + 70, vy, 12, 2, PAL.outCool);
    }

    drawSlopedZincRoof(buf, ox + 6, oy + 94, 82, 10, 608);
    // Rolling steel shutter
    const sx = ox + 12, sy = oy + 106, sw = 68, sh = 68;
    buf.rect(sx - 2, sy - 2, sw + 4, sh + 2, PAL.creamShade);
    for (let py = 0; py < sh; py++) {
      buf.rect(sx, sy + py, sw, 1, py % 4 === 0 ? PAL.zincHi : py % 4 === 1 ? PAL.zincBase : py % 4 === 2 ? PAL.zincMid : PAL.zincShade);
    }
    buf.rect(sx, sy + sh - 5, sw, 5, PAL.zincDeep);
    buf.rect(sx + 28, sy + sh - 4, 12, 2, PAL.ironHi);

    // Rainwater drainpipe on right edge
    buf.rect(ox + w - 9, oy + 14, 4, h - 14, PAL.zincShade);
    buf.rect(ox + w - 9, oy + 14, 1, h - 14, PAL.zincHi);
    drawBrickPatch(buf, ox + 4, oy + 148, 10, 14, 507);
    buf.rect(ox, oy + h - 4, w, 4, PAL.concShade);
  }

  return buf;
}
