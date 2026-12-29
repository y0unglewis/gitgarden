import { PixelBuffer, withAlpha } from "./canvas-buffer";
import { PAL } from "./palette";

/**
 * Vietnamese Sidewalk Coffee Stall & Props Sprite Sheet (256 x 160).
 * Counter, low table, red/blue stools, stacked stools, phin, iced coffee,
 * tea jug, thermos, metal tray, 4-frame electric fan, 4-frame coffee steam,
 * newspaper, supplies crate, and long-streak festive decorations.
 */

function drawPlasticStool(
  buf: PixelBuffer,
  ox: number,
  oy: number,
  hi: string,
  base: string,
  shade: string,
  dark: string,
): void {
  // Grounded contact shadow
  buf.ellipse(ox + 6, oy + 10, 5, 2, withAlpha(PAL.shadowHex, 0.42), true);

  // Molded angled legs
  buf.rect(ox + 2, oy + 5, 2, 6, shade);
  buf.rect(ox + 8, oy + 5, 2, 6, dark);
  buf.rect(ox + 5, oy + 6, 2, 4, shade);
  // Horizontal brace
  buf.rect(ox + 3, oy + 7, 6, 1, dark);

  // Seat slab (3/4 top-down)
  buf.rect(ox + 1, oy + 2, 10, 4, base);
  buf.rect(ox + 2, oy + 1, 8, 2, hi);
  buf.rect(ox + 1, oy + 5, 10, 1, shade);
  // Specular rim & iconic center finger-hole
  buf.rect(ox + 2, oy + 2, 8, 1, hi);
  buf.rect(ox + 5, oy + 3, 2, 1, dark);
  buf.set(ox + 1, oy + 1, base);
}

function drawStackedStools(
  buf: PixelBuffer,
  ox: number,
  oy: number,
  hi: string,
  base: string,
  shade: string,
  dark: string,
): void {
  buf.ellipse(ox + 7, oy + 20, 6, 2, withAlpha(PAL.shadowHex, 0.45), true);
  // 4 stacked plastic stools tightly nested
  for (let i = 0; i < 4; i++) {
    const sy = oy + 11 - i * 3;
    // Lower rim edge of each stacked seat
    buf.rect(ox + 2, sy + 1, 10, 2, base);
    buf.rect(ox + 2, sy + 2, 10, 1, shade);
    buf.rect(ox + 2, sy, 10, 1, hi);
    buf.rect(ox + 1, sy + 1, 1, 2, shade);
    buf.rect(ox + 12, sy + 1, 1, 2, dark);
  }
  // Bottom visible legs
  buf.rect(ox + 3, oy + 14, 2, 7, shade);
  buf.rect(ox + 9, oy + 14, 2, 7, dark);
  buf.rect(ox + 6, oy + 15, 2, 5, shade);
  buf.rect(ox + 4, oy + 17, 6, 1, dark);
  // Top hole
  buf.rect(ox + 6, oy + 3, 2, 1, dark);
}

export function buildCafePropsSheet(): PixelBuffer {
  const buf = new PixelBuffer(256, 160);

  // --- 1. cafe_counter (0, 0, 58, 36) ---
  {
    const ox = 0, oy = 0;
    // Grounded contact shadow
    buf.rect(ox + 2, oy + 32, 54, 4, withAlpha(PAL.shadowHex, 0.45), true);

    // Front dark teak wood paneled counter body
    buf.rect(ox + 2, oy + 14, 54, 19, PAL.woodMid);
    buf.outlineRect(ox + 2, oy + 14, 54, 19, PAL.outWarm);
    // Vertical tongue-and-groove wood planks
    for (let px = ox + 6; px < ox + 54; px += 6) {
      buf.rect(px, oy + 15, 1, 16, PAL.woodDark);
      buf.rect(px + 1, oy + 15, 1, 16, PAL.woodBase);
    }
    // Lower kick plate
    buf.rect(ox + 3, oy + 30, 52, 2, PAL.woodDark);

    // Vintage painted front panel strip (plenty of room for Vietnamese diacritics)
    buf.rect(ox + 7, oy + 17, 44, 11, PAL.signRedShade);
    buf.outlineRect(ox + 7, oy + 17, 44, 11, PAL.goldShade);
    const frontTxt = "CÀ PHÊ";
    const ftw = buf.measurePixelText(frontTxt, 1);
    buf.drawPixelText(frontTxt, ox + 7 + Math.floor((44 - ftw) / 2), oy + 21, PAL.goldText, PAL.signRedDark, 1);

    // Stainless steel prep tabletop (3/4 view)
    buf.rect(ox + 1, oy + 11, 56, 4, PAL.steelBase);
    buf.rect(ox + 1, oy + 11, 56, 1, PAL.steelHi);
    buf.rect(ox + 1, oy + 14, 56, 1, PAL.steelShade);
    buf.rect(ox + 2, oy + 15, 54, 1, PAL.woodDark);

    // Left glass display case (holding condensed milk cans, pastry, tea jars)
    buf.rect(ox + 4, oy + 2, 20, 10, "#9ab6bf");
    buf.outlineRect(ox + 4, oy + 2, 20, 10, PAL.steelMid);
    buf.rect(ox + 5, oy + 3, 18, 8, "#3e5359");
    // Diagonal glass reflection
    buf.line(ox + 6, oy + 4, ox + 10, oy + 10, "#c8e0e6");
    buf.line(ox + 8, oy + 4, ox + 12, oy + 10, "#a8ccd4");
    // Condensed milk tins inside
    buf.rect(ox + 6, oy + 6, 4, 5, PAL.creamBase);
    buf.rect(ox + 6, oy + 8, 4, 1, PAL.signRedBase);
    buf.rect(ox + 12, oy + 7, 4, 4, PAL.creamBase);
    buf.rect(ox + 12, oy + 8, 4, 1, PAL.stoolBlueBase);
    buf.rect(ox + 17, oy + 5, 4, 6, PAL.coffeeMid);
    buf.rect(ox + 17, oy + 5, 4, 1, PAL.steelHi);

    // Right counter top items: iced bucket, coffee phin setup, small towel
    buf.rect(ox + 29, oy + 6, 8, 6, PAL.steelBase);
    buf.rect(ox + 29, oy + 6, 8, 1, PAL.steelHi);
    buf.rect(ox + 30, oy + 5, 6, 1, PAL.iceHi);

    // Small steel phin on glass
    buf.rect(ox + 41, oy + 8, 4, 4, PAL.coffeeDark);
    buf.rect(ox + 40, oy + 5, 6, 3, PAL.steelHi);
    buf.rect(ox + 40, oy + 7, 6, 1, PAL.steelShade);

    // Folded blue cloth towel hanging off right edge
    buf.rect(ox + 49, oy + 12, 5, 8, PAL.stoolBlueBase);
    buf.rect(ox + 49, oy + 12, 2, 8, PAL.stoolBlueHi);
    buf.rect(ox + 49, oy + 19, 5, 1, PAL.stoolBlueDark);
  }

  // --- 2. table_low (64, 0, 24, 18) ---
  {
    const ox = 64, oy = 0;
    buf.ellipse(ox + 12, oy + 15, 10, 3, withAlpha(PAL.shadowHex, 0.42), true);
    // Folding stainless legs
    buf.rect(ox + 3, oy + 8, 2, 8, PAL.steelShade);
    buf.rect(ox + 19, oy + 8, 2, 8, PAL.steelShade);
    buf.line(ox + 4, oy + 9, ox + 19, oy + 15, PAL.steelMid);
    buf.line(ox + 19, oy + 9, ox + 4, oy + 15, PAL.steelShade);

    // Round-cornered tabletop in crisp 3/4 view
    buf.rect(ox + 2, oy + 2, 20, 7, PAL.steelBase);
    buf.rect(ox + 3, oy + 1, 18, 2, PAL.steelHi);
    buf.rect(ox + 2, oy + 8, 20, 2, PAL.steelShade);
    buf.outlineRect(ox + 2, oy + 2, 20, 7, PAL.steelMid);
    // Soft metallic reflection streak across surface
    buf.line(ox + 6, oy + 3, ox + 10, oy + 7, PAL.steelHi);
    buf.line(ox + 7, oy + 3, ox + 11, oy + 7, PAL.steelHi);
  }

  // --- 3. stool_red (96, 0, 12, 12) ---
  drawPlasticStool(buf, 96, 0, PAL.stoolRedHi, PAL.stoolRedBase, PAL.stoolRedShade, PAL.stoolRedDark);

  // --- 4. stool_blue (112, 0, 12, 12) ---
  drawPlasticStool(buf, 112, 0, PAL.stoolBlueHi, PAL.stoolBlueBase, PAL.stoolBlueShade, PAL.stoolBlueDark);

  // --- 5. stool_stack_red (128, 0, 14, 22) ---
  drawStackedStools(buf, 128, 0, PAL.stoolRedHi, PAL.stoolRedBase, PAL.stoolRedShade, PAL.stoolRedDark);

  // --- 6. stool_stack_blue (148, 0, 14, 22) ---
  drawStackedStools(buf, 148, 0, PAL.stoolBlueHi, PAL.stoolBlueBase, PAL.stoolBlueShade, PAL.stoolBlueDark);

  // --- 7. coffee_phin (168, 0, 10, 12) ---
  {
    const ox = 168, oy = 0;
    // Glass bottom
    buf.rect(ox + 3, oy + 7, 4, 4, PAL.milkCream);
    buf.rect(ox + 3, oy + 7, 4, 2, PAL.coffeeDark);
    buf.rect(ox + 2, oy + 10, 6, 1, PAL.steelShade);
    // Brushed steel phin plate + chamber + lid knob
    buf.rect(ox + 1, oy + 6, 8, 1, PAL.steelHi);
    buf.rect(ox + 2, oy + 2, 6, 4, PAL.steelBase);
    buf.rect(ox + 2, oy + 2, 2, 4, PAL.steelHi);
    buf.rect(ox + 6, oy + 2, 2, 4, PAL.steelShade);
    buf.rect(ox + 4, oy + 0, 2, 2, PAL.steelHi);
    // Handle
    buf.rect(ox + 8, oy + 3, 1, 2, PAL.steelMid);
  }

  // --- 8. iced_coffee (184, 0, 8, 10) ---
  {
    const ox = 184, oy = 0;
    buf.rect(ox + 2, oy + 3, 4, 6, PAL.coffeeMid);
    buf.rect(ox + 2, oy + 7, 4, 2, PAL.milkCream); // condensed milk layer!
    buf.rect(ox + 2, oy + 3, 2, 2, PAL.iceHi); // ice cube highlight
    buf.rect(ox + 4, oy + 4, 2, 2, PAL.iceHi);
    buf.rect(ox + 1, oy + 2, 6, 1, PAL.steelHi);
    // Red straw
    buf.line(ox + 5, oy + 0, ox + 4, oy + 3, PAL.stoolRedHi);
  }

  // --- 9. tea_container (198, 0, 12, 14) ---
  {
    const ox = 198, oy = 0;
    buf.ellipse(ox + 6, oy + 12, 5, 2, withAlpha(PAL.shadowHex, 0.35), true);
    buf.rect(ox + 2, oy + 4, 8, 8, PAL.teaAmber);
    buf.rect(ox + 2, oy + 4, 2, 8, "#e6b86a");
    buf.rect(ox + 8, oy + 4, 2, 8, PAL.teaShade);
    // Plastic ribbed lid & handle
    buf.rect(ox + 1, oy + 2, 10, 2, PAL.stoolBlueBase);
    buf.rect(ox + 2, oy + 1, 8, 1, PAL.stoolBlueHi);
    buf.rect(ox + 10, oy + 5, 2, 5, PAL.stoolBlueShade);
    buf.rect(ox + 10, oy + 5, 1, 1, PAL.stoolBlueHi);
  }

  // --- 10. thermos (216, 0, 10, 16) ---
  {
    const ox = 216, oy = 0;
    buf.ellipse(ox + 5, oy + 14, 4, 2, withAlpha(PAL.shadowHex, 0.35), true);
    buf.rect(ox + 2, oy + 4, 6, 10, PAL.thermosRed);
    buf.rect(ox + 2, oy + 4, 2, 10, PAL.thermosHi);
    buf.rect(ox + 7, oy + 4, 1, 10, PAL.thermosShade);
    // Vintage floral cream band
    buf.rect(ox + 2, oy + 8, 6, 3, PAL.creamBase);
    buf.set(ox + 4, oy + 9, PAL.bougBase);
    buf.set(ox + 6, oy + 9, PAL.leafBase);
    // Handle & cork/red cup cap
    buf.rect(ox + 8, oy + 5, 1, 7, PAL.creamBase);
    buf.rect(ox + 2, oy + 1, 6, 3, PAL.creamHi);
    buf.rect(ox + 3, oy + 0, 4, 1, PAL.woodBase);
  }

  // --- 11. metal_tray (232, 0, 16, 10) ---
  {
    const ox = 232, oy = 0;
    buf.ellipse(ox + 8, oy + 7, 7, 3, PAL.steelShade);
    buf.ellipse(ox + 8, oy + 6, 6, 2, PAL.steelHi);
    // Two tiny iced tea glasses resting on tray
    buf.rect(ox + 4, oy + 2, 3, 4, PAL.teaAmber);
    buf.set(ox + 4, oy + 2, PAL.iceHi);
    buf.rect(ox + 9, oy + 3, 3, 4, PAL.coffeeMid);
    buf.set(ox + 9, oy + 6, PAL.milkCream);
  }

  // --- 12. electric_fan (0, 40, 64, 24) — 4 horizontal frames of 16x24 ---
  for (let frame = 0; frame < 4; frame++) {
    const ox = frame * 16, oy = 40;
    buf.ellipse(ox + 8, oy + 21, 5, 2, withAlpha(PAL.shadowHex, 0.35), true);
    // Base & column
    buf.rect(ox + 4, oy + 19, 8, 3, PAL.fanBlueDark);
    buf.rect(ox + 5, oy + 18, 6, 1, PAL.fanBlue);
    buf.rect(ox + 7, oy + 13, 2, 6, PAL.steelMid);
    buf.set(ox + 7, oy + 14, PAL.steelHi);
    // Protective wire cage
    buf.ellipse(ox + 8, oy + 8, 6, 6, PAL.steelShade);
    buf.ellipse(ox + 8, oy + 8, 5, 5, "#2f3d42");
    // Animated rotating blades (4 distinct angles)
    if (frame === 0) {
      buf.rect(ox + 7, oy + 4, 2, 8, PAL.fanBlue);
      buf.rect(ox + 4, oy + 7, 8, 2, PAL.fanBlue);
      buf.set(ox + 7, oy + 4, "#8fd6e0");
    } else if (frame === 1) {
      buf.line(ox + 5, oy + 5, ox + 11, oy + 11, PAL.fanBlue);
      buf.line(ox + 11, oy + 5, ox + 5, oy + 11, PAL.fanBlue);
      buf.set(ox + 5, oy + 5, "#8fd6e0");
      buf.set(ox + 10, oy + 6, "#8fd6e0");
    } else if (frame === 2) {
      buf.rect(ox + 6, oy + 4, 2, 8, "#6dbac7");
      buf.rect(ox + 4, oy + 8, 8, 2, PAL.fanBlueDark);
    } else {
      buf.line(ox + 6, oy + 5, ox + 10, oy + 11, "#6dbac7");
      buf.line(ox + 10, oy + 5, ox + 6, oy + 11, PAL.fanBlueDark);
    }
    // Center badge & outer grille rim
    buf.rect(ox + 7, oy + 7, 2, 2, PAL.creamHi);
    buf.set(ox + 2, oy + 8, PAL.steelHi);
    buf.set(ox + 13, oy + 8, PAL.steelHi);
    buf.set(ox + 8, oy + 2, PAL.steelHi);
    buf.set(ox + 8, oy + 14, PAL.steelMid);
  }

  // --- 13. coffee_steam (72, 40, 48, 16) — 4 frames of 12x16 ---
  for (let frame = 0; frame < 4; frame++) {
    const ox = 72 + frame * 12, oy = 40;
    const pts: Array<[number, number, number]> = [
      [5, 13 - frame, 0.85],
      [6 - (frame % 2), 11 - frame, 0.88],
      [5 + (frame >= 2 ? 1 : 0), 9 - frame, 0.72],
      [4 + (frame % 2), 6 - Math.floor(frame / 2), 0.55],
      [7, 12 - ((frame + 1) % 4), 0.7],
      [6, 8 - ((frame + 2) % 4), 0.52],
    ];
    for (const [px, py, a] of pts) {
      buf.blend(ox + px, oy + py, withAlpha("#fff7ea", a));
      buf.blend(ox + px + 1, oy + py, withAlpha("#e8dfd0", a * 0.65));
    }
  }

  // --- 14. newspaper (128, 40, 12, 8) ---
  {
    const ox = 128, oy = 40;
    buf.rect(ox + 1, oy + 2, 10, 5, PAL.creamBase);
    buf.rect(ox + 1, oy + 2, 10, 1, PAL.creamHi);
    buf.rect(ox + 1, oy + 6, 10, 1, PAL.creamShade);
    buf.rect(ox + 2, oy + 3, 4, 2, PAL.concShade);
    buf.rect(ox + 7, oy + 3, 3, 1, PAL.signRedBase);
    buf.rect(ox + 7, oy + 5, 3, 1, PAL.concMid);
  }

  // --- 15. coffee_supplies (148, 40, 20, 16) ---
  {
    const ox = 148, oy = 40;
    buf.rect(ox + 1, oy + 13, 18, 3, withAlpha(PAL.shadowHex, 0.4), true);
    // Wooden crate
    buf.rect(ox + 1, oy + 5, 18, 10, PAL.woodBase);
    buf.outlineRect(ox + 1, oy + 5, 18, 10, PAL.outWarm);
    buf.rect(ox + 2, oy + 8, 16, 1, PAL.woodDark);
    buf.rect(ox + 2, oy + 11, 16, 1, PAL.woodDark);
    buf.rect(ox + 2, oy + 6, 16, 1, PAL.woodHi);
    // Burlap coffee bean bag peeking out left
    buf.ellipse(ox + 7, oy + 4, 4, 3, PAL.creamShade);
    buf.ellipse(ox + 7, oy + 3, 3, 2, PAL.creamBase);
    // Red coffee tin peeking out right
    buf.rect(ox + 12, oy + 2, 5, 4, PAL.signRedBase);
    buf.rect(ox + 12, oy + 2, 5, 1, PAL.steelHi);
  }

  // --- 16. streak_chalkboard (176, 40, 16, 22) ---
  {
    const ox = 176, oy = 40;
    buf.ellipse(ox + 8, oy + 20, 6, 2, withAlpha(PAL.shadowHex, 0.4), true);
    // Wooden A-frame
    buf.line(ox + 2, oy + 20, ox + 4, oy + 2, PAL.woodBase);
    buf.line(ox + 13, oy + 20, ox + 11, oy + 2, PAL.woodDark);
    buf.rect(ox + 3, oy + 3, 10, 14, PAL.woodBase);
    buf.rect(ox + 4, oy + 4, 8, 12, "#22332c");
    // Tiny chalk doodles (coffee cup + text strokes)
    buf.rect(ox + 5, oy + 6, 6, 1, PAL.goldText);
    buf.rect(ox + 6, oy + 9, 4, 3, PAL.creamHi);
    buf.set(ox + 10, oy + 10, PAL.creamHi);
    buf.rect(ox + 5, oy + 13, 5, 1, PAL.bougHi);
  }

  // --- 17. streak_blossom_pot (200, 40, 22, 30) ---
  {
    const ox = 200, oy = 40;
    buf.ellipse(ox + 11, oy + 27, 7, 2, withAlpha(PAL.shadowHex, 0.42), true);
    // Ceramic blue-and-white Saigon flower pot
    buf.rect(ox + 6, oy + 19, 10, 8, PAL.creamBase);
    buf.rect(ox + 5, oy + 17, 12, 2, PAL.creamHi);
    buf.rect(ox + 7, oy + 21, 8, 2, PAL.stoolBlueBase);
    buf.rect(ox + 7, oy + 26, 8, 1, PAL.concShade);
    buf.outlineRect(ox + 6, oy + 18, 10, 9, PAL.outCool);
    // Trunk & lush golden-yellow mai blossom canopy (iconic long-streak celebration!)
    buf.line(ox + 11, oy + 17, ox + 10, oy + 9, PAL.woodDark);
    buf.line(ox + 10, oy + 12, ox + 15, oy + 8, PAL.woodDark);
    buf.line(ox + 10, oy + 11, ox + 5, oy + 9, PAL.woodDark);
    buf.ellipse(ox + 11, oy + 9, 9, 6, PAL.leafDark);
    buf.ellipse(ox + 10, oy + 8, 8, 5, PAL.leafBase);
    // Golden blossoms
    const blooms: Array<[number, number]> = [
      [5, 8], [8, 5], [12, 4], [16, 7], [14, 11], [9, 10], [6, 12], [11, 7], [18, 9],
    ];
    for (const [bx, by] of blooms) {
      buf.rect(ox + bx, oy + by, 2, 2, PAL.blossomYellow);
      buf.set(ox + bx, oy + by, PAL.blossomYellowHi);
    }
  }

  // --- 18. streak_string_lights (0, 80, 140, 36) — 2 vertical frames of 140x18 ---
  for (let frame = 0; frame < 2; frame++) {
    const ox = 0, oy = 80 + frame * 18;
    for (let px = 0; px < 140; px++) {
      const sag = Math.round(Math.sin((px / 139) * Math.PI) * 5);
      buf.set(ox + px, oy + 2 + sag, PAL.outCool);
      if (px > 4 && px < 136 && px % 14 === 0) {
        const bright = (Math.floor(px / 14) + frame) % 2 === 0;
        buf.rect(ox + px, oy + 4 + sag, 2, 3, bright ? PAL.warmCore : PAL.warmGlow);
        buf.set(ox + px, oy + 3 + sag, PAL.ironBase);
      }
    }
  }

  return buf;
}
