import { PixelBuffer, withAlpha } from "./canvas-buffer";
import { PAL } from "./palette";

/**
 * Phase 1.2 Personal Landmarks & Cultural Props Sheet (320 x 192).
 * - komorebi_tree (46x68) & komorebi_dapple (76x28)
 * - Cute white seal café mascot: seal_cafe_sign (24x28) & seal_cafe_emblem (18x16)
 * - Interactive neighborhood noticeboard: noticeboard_hem (28x30)
 * - HCMUTE flagpole hcmute_flag (16x48, 2f) & bike_rack (34x16)
 * - Environmental details: public_phone_booth (22x36), wire_bird (10x10, 2f),
 *   balcony_laundry (46x16, 2f), wall_clock (10x10), student_backpack (12x14),
 *   cafe_menu_board (18x22)
 * - HCMUTE-inspired university students: char_student_a & char_student_b (18x32, 2f)
 */

function drawSealMascot(buf: PixelBuffer, cx: number, cy: number): void {
  // Original chubby white seal mascot sitting beside Vietnamese iced milk coffee
  buf.ellipse(cx - 2, cy + 2, 5, 4, PAL.sealBase);
  buf.ellipse(cx - 3, cy + 1, 4, 3, PAL.sealHi);
  // Flipper
  buf.rect(cx - 7, cy + 3, 3, 2, PAL.sealShade);
  // Round head
  buf.ellipse(cx - 3, cy - 2, 4, 3, PAL.sealHi);
  // Cute dark eyes, nose, rosy cheek
  buf.set(cx - 5, cy - 3, PAL.outWarm);
  buf.set(cx - 1, cy - 3, PAL.outWarm);
  buf.set(cx - 3, cy - 2, PAL.outWarm);
  buf.set(cx - 6, cy - 2, PAL.sealBlush);
  buf.set(cx, cy - 2, PAL.sealBlush);
  // Tiny glass of cà phê sữa đá beside seal!
  buf.rect(cx + 3, cy + 1, 4, 5, PAL.coffeeMid);
  buf.rect(cx + 3, cy + 4, 4, 2, PAL.milkCream);
  buf.rect(cx + 3, cy + 1, 2, 1, PAL.iceHi);
  buf.set(cx + 5, cy - 1, PAL.stoolRedHi); // straw
}

function drawStudent(
  buf: PixelBuffer,
  ox: number,
  oy: number,
  frame: number,
  variant: "a" | "b",
): void {
  const bob = frame === 1 ? 1 : 0;
  buf.ellipse(ox + 9, oy + 30, 6, 2, withAlpha(PAL.shadowHex, 0.4), true);

  // Dark trousers / jeans & sneakers
  buf.rect(ox + 6, oy + 22, 3, 7, variant === "a" ? "#263345" : "#3a4554");
  buf.rect(ox + 10 + (frame === 1 ? 1 : 0), oy + 22, 3, 7, "#1e2736");
  buf.rect(ox + 5, oy + 29, 4, 2, PAL.uteWhiteBase);
  buf.rect(ox + 10 + (frame === 1 ? 1 : 0), oy + 29, 4, 2, PAL.uteWhiteBase);

  // University blue-and-white shirt palette inspired by HCMUTE student attire
  if (variant === "a") {
    buf.rect(ox + 5, oy + 12 + bob, 9, 10, PAL.uteWhiteHi);
    buf.rect(ox + 5, oy + 12 + bob, 2, 9, PAL.uteNavyHi);
    buf.rect(ox + 12, oy + 12 + bob, 2, 9, PAL.uteNavy);
    buf.rect(ox + 7, oy + 12 + bob, 5, 2, PAL.uteNavy);
  } else {
    buf.rect(ox + 5, oy + 12 + bob, 9, 10, PAL.uteNavyHi);
    buf.rect(ox + 5, oy + 12 + bob, 9, 4, PAL.uteWhiteHi);
    buf.rect(ox + 7, oy + 12 + bob, 5, 1, PAL.uteNavy);
  }

  // Backpack straps / silhouette
  buf.rect(ox + 3, oy + 13 + bob, 2, 6, PAL.skinBase);
  buf.rect(ox + 14, oy + 13 + bob, 2, 6, PAL.skinBase);
  buf.rect(ox + 6, oy + 13 + bob, 1, 6, PAL.shutterDeep);
  buf.rect(ox + 12, oy + 13 + bob, 1, 6, PAL.shutterDeep);

  // Head
  buf.rect(ox + 7, oy + 3 + bob, 5, 1, PAL.hairDark);
  buf.rect(ox + 6, oy + 4 + bob, 7, 2, PAL.hairDark);
  buf.rect(ox + 7, oy + 6 + bob, 5, 5, PAL.skinBase);
  buf.rect(ox + 7, oy + 6 + bob, 2, 4, PAL.skinHi);
  buf.set(ox + 8, oy + 8 + bob, PAL.outWarm);
  buf.set(ox + 11, oy + 8 + bob, PAL.outWarm);
}

export function buildPersonalLandmarksSheet(): PixelBuffer {
  const buf = new PixelBuffer(320, 192);

  // --- 1. komorebi_tree (0, 0, 46, 68) — leafy sidewalk tree beside bookshop ---
  {
    const ox = 0, oy = 0;
    buf.ellipse(ox + 23, oy + 64, 14, 3, withAlpha(PAL.shadowHex, 0.36), true);
    // Trunk & stone sidewalk tree grate
    buf.rect(ox + 16, oy + 60, 14, 6, PAL.concMid);
    buf.outlineRect(ox + 16, oy + 60, 14, 6, PAL.concDeep);
    buf.rect(ox + 20, oy + 34, 6, 28, PAL.woodMid);
    buf.rect(ox + 20, oy + 34, 2, 28, PAL.woodHi);
    buf.rect(ox + 24, oy + 34, 2, 28, PAL.woodDark);
    // Layered dappled canopy
    const puffs: Array<[number, number, number, number, string]> = [
      [23, 24, 19, 14, PAL.leafDark],
      [14, 28, 12, 10, PAL.leafDark],
      [32, 26, 12, 10, PAL.leafDark],
      [22, 20, 17, 12, PAL.leafBase],
      [13, 24, 10, 8, PAL.leafBase],
      [31, 22, 10, 8, PAL.leafBase],
      [18, 14, 11, 7, PAL.leafHi],
      [29, 16, 9, 6, PAL.leafHi],
      [12, 20, 6, 4, PAL.leafHi],
    ];
    for (const [cx, cy, rx, ry, col] of puffs) {
      buf.ellipse(ox + cx, oy + cy, rx, ry, col);
    }
    // Delicate sunlight flecks filtering through top leaves
    for (const [sx, sy] of [[15, 13], [21, 10], [28, 14], [19, 18], [32, 18]] as const) {
      buf.rect(ox + sx, oy + sy, 2, 1, "#c8e089");
    }
  }

  // --- 2. komorebi_dapple (52, 0, 76, 28) — golden dappled sunlight on pavement (dayOnly!) ---
  {
    const ox = 52, oy = 0;
    const spots: Array<[number, number, number, number]> = [
      [14, 10, 10, 4], [30, 8, 8, 3], [46, 12, 12, 4],
      [22, 18, 11, 4], [40, 20, 9, 3], [60, 16, 8, 3],
    ];
    for (const [sx, sy, rx, ry] of spots) {
      buf.ellipse(ox + sx, oy + sy, rx, ry, withAlpha("#fff0b3", 0.34), true);
      buf.ellipse(ox + sx - 1, oy + sy - 1, Math.max(2, rx - 4), Math.max(1, ry - 2), withAlpha("#fff7d4", 0.38), true);
    }
  }

  // --- 3. seal_cafe_sign (136, 0, 24, 28) — Vintage wooden café sign with cute white seal! ---
  {
    const ox = 136, oy = 0;
    buf.ellipse(ox + 12, oy + 26, 9, 2, withAlpha(PAL.shadowHex, 0.42), true);
    // A-frame wooden legs
    buf.line(ox + 3, oy + 26, ox + 5, oy + 3, PAL.woodBase);
    buf.line(ox + 20, oy + 26, ox + 18, oy + 3, PAL.woodDark);
    buf.rect(ox + 4, oy + 3, 16, 20, PAL.woodDark);
    buf.rect(ox + 5, oy + 4, 14, 18, "#293842");
    buf.outlineRect(ox + 5, oy + 4, 14, 18, PAL.goldShade);
    drawSealMascot(buf, ox + 12, oy + 14);
    buf.rect(ox + 6, oy + 5, 12, 1, PAL.goldText);
  }

  // --- 4. seal_cafe_emblem (168, 0, 18, 16) — Secondary exterior seal café plaque ---
  {
    const ox = 168, oy = 0;
    buf.rect(ox + 1, oy + 1, 16, 14, PAL.woodDark);
    buf.rect(ox + 2, oy + 2, 14, 12, "#2f4f5c");
    buf.outlineRect(ox + 2, oy + 2, 14, 12, PAL.goldText);
    drawSealMascot(buf, ox + 9, oy + 8);
  }

  // --- 5. noticeboard_hem (194, 0, 28, 30) — Interactive Vietnamese neighborhood noticeboard ---
  {
    const ox = 194, oy = 0;
    buf.ellipse(ox + 14, oy + 28, 12, 2, withAlpha(PAL.shadowHex, 0.42), true);
    // Metal/wood legs
    buf.rect(ox + 5, oy + 20, 2, 9, PAL.woodDark);
    buf.rect(ox + 21, oy + 20, 2, 9, PAL.woodDark);
    // Small protective sloped tin awning cap
    buf.rect(ox + 1, oy + 1, 26, 4, PAL.shutterBase);
    buf.rect(ox + 1, oy + 1, 26, 1, PAL.shutterHi);
    // Cork & wooden frame
    buf.rect(ox + 2, oy + 5, 24, 16, PAL.woodBase);
    buf.outlineRect(ox + 2, oy + 5, 24, 16, PAL.woodDark);
    buf.rect(ox + 4, oy + 7, 20, 12, PAL.corkBase);
    buf.rect(ox + 4, oy + 17, 20, 2, PAL.corkShade);
    // Colorful pinned neighborhood paper notes!
    buf.rect(ox + 5, oy + 8, 6, 7, PAL.creamHi);
    buf.set(ox + 7, oy + 8, PAL.signRedHi); // pin
    buf.rect(ox + 12, oy + 9, 5, 6, PAL.ochreHi);
    buf.set(ox + 14, oy + 9, PAL.stoolBlueBase);
    buf.rect(ox + 18, oy + 8, 5, 8, PAL.paperWarm);
    buf.set(ox + 20, oy + 8, PAL.signRedBase);
    // Tiny text stroke lines
    buf.rect(ox + 6, oy + 11, 4, 1, PAL.concShade);
    buf.rect(ox + 6, oy + 13, 3, 1, PAL.concShade);
    buf.rect(ox + 19, oy + 11, 3, 1, PAL.concShade);
    buf.rect(ox + 19, oy + 13, 3, 1, PAL.concShade);
  }

  // --- 6. hcmute_flag (230, 0, 32, 48) — 2 frames of 16x48 ---
  for (let frame = 0; frame < 2; frame++) {
    const ox = 230 + frame * 16, oy = 0;
    buf.rect(ox + 2, oy + 2, 2, 45, PAL.steelBase);
    buf.rect(ox + 2, oy + 2, 1, 45, PAL.steelHi);
    buf.rect(ox + 1, oy + 1, 4, 2, PAL.goldText);
    // Fluttering red flag with yellow star
    const wave = frame === 1 ? 1 : 0;
    buf.rect(ox + 4, oy + 3, 11, 7, PAL.uteFlagRed);
    buf.rect(ox + 9, oy + 3 + wave, 6, 7, PAL.uteFlagRed);
    buf.rect(ox + 8, oy + 5, 3, 3, PAL.uteFlagGold);
    buf.set(ox + 9, oy + 4, PAL.uteFlagGold);
  }

  // --- 7. bike_rack (270, 0, 34, 16) — Metal campus bicycle parking rack ---
  {
    const ox = 270, oy = 0;
    buf.rect(ox + 2, oy + 13, 30, 2, PAL.ironDark);
    for (let rx = ox + 4; rx <= ox + 28; rx += 6) {
      buf.rect(rx, oy + 3, 1, 11, PAL.steelBase);
      buf.rect(rx + 2, oy + 3, 1, 11, PAL.steelShade);
      buf.rect(rx, oy + 2, 3, 1, PAL.steelHi);
    }
  }

  // --- 8. public_phone_booth (52, 34, 22, 36) — Vintage Vietnamese teal public payphone ---
  {
    const ox = 52, oy = 34;
    buf.ellipse(ox + 11, oy + 34, 9, 2, withAlpha(PAL.shadowHex, 0.42), true);
    buf.rect(ox + 3, oy + 4, 16, 30, PAL.phoneTealBase);
    buf.rect(ox + 3, oy + 4, 3, 30, PAL.phoneTealHi);
    buf.rect(ox + 16, oy + 4, 3, 30, PAL.phoneTealDark);
    buf.outlineRect(ox + 3, oy + 4, 16, 30, PAL.outCool);
    buf.rect(ox + 2, oy + 2, 18, 3, PAL.creamHi);
    // Glass door panes
    buf.rect(ox + 6, oy + 8, 10, 14, "#9cd0d4");
    buf.outlineRect(ox + 6, oy + 8, 10, 14, PAL.phoneTealDark);
    // Tiny receiver & keypad inside
    buf.rect(ox + 9, oy + 12, 4, 6, PAL.ironBase);
    buf.set(ox + 10, oy + 13, PAL.creamHi);
    buf.rect(ox + 6, oy + 25, 10, 7, PAL.phoneTealDark);
  }

  // --- 9. wire_bird (82, 36, 20, 10) — 2 frames of 10x10 ---
  for (let frame = 0; frame < 2; frame++) {
    const ox = 82 + frame * 10, oy = 36;
    const headShift = frame === 1 ? 1 : 0;
    buf.rect(ox + 3, oy + 6, 4, 2, "#6e5a4a");
    buf.rect(ox + 2 + headShift, oy + 4, 3, 2, "#876e5a");
    buf.set(ox + 1 + headShift, oy + 4, PAL.ochreHi); // beak
    buf.set(ox + 3 + headShift, oy + 4, PAL.outWarm); // eye
    buf.rect(ox + 7, oy + 5, 2, 1, "#4d3e33"); // tail
    buf.set(ox + 4, oy + 8, PAL.woodDark);
    buf.set(ox + 6, oy + 8, PAL.woodDark);
  }

  // --- 10. balcony_laundry (110, 36, 46, 32) — 2 vertical frames of 46x16 ---
  for (let frame = 0; frame < 2; frame++) {
    const ox = 110, oy = 36 + frame * 16;
    const sway = frame === 1 ? 1 : 0;
    buf.line(ox, oy + 2, ox + 45, oy + 3, PAL.concDeep);
    // Shirt 1
    buf.rect(ox + 6 + sway, oy + 3, 8, 8, PAL.creamHi);
    buf.rect(ox + 4 + sway, oy + 3, 12, 3, PAL.creamHi);
    buf.rect(ox + 6 + sway, oy + 10, 8, 1, PAL.creamShade);
    // Shirt 2
    buf.rect(ox + 20, oy + 3, 8, 9, "#7d9db8");
    buf.rect(ox + 18, oy + 3, 12, 3, "#a2bfd6");
    // Towel
    buf.rect(ox + 34 - sway, oy + 3, 7, 10, "#d47366");
    buf.rect(ox + 34 - sway, oy + 11, 7, 2, "#9e483d");
  }

  // --- 11. wall_clock (168, 24, 10, 10) ---
  {
    const ox = 168, oy = 24;
    buf.ellipse(ox + 5, oy + 5, 4, 4, PAL.woodDark);
    buf.ellipse(ox + 5, oy + 5, 3, 3, PAL.creamHi);
    buf.set(ox + 5, oy + 5, PAL.outWarm);
    buf.set(ox + 5, oy + 3, PAL.outWarm);
    buf.set(ox + 7, oy + 5, PAL.signRedBase);
  }

  // --- 12. student_backpack (168, 42, 12, 14) ---
  {
    const ox = 168, oy = 42;
    buf.ellipse(ox + 6, oy + 12, 5, 2, withAlpha(PAL.shadowHex, 0.35), true);
    buf.rect(ox + 2, oy + 3, 8, 9, PAL.uteNavy);
    buf.rect(ox + 3, oy + 2, 6, 2, PAL.uteNavyHi);
    buf.rect(ox + 3, oy + 7, 6, 4, PAL.uteWhiteBase);
    buf.outlineRect(ox + 2, oy + 3, 8, 9, PAL.outCool);
  }

  // --- 13. cafe_menu_board (194, 38, 18, 22) ---
  {
    const ox = 194, oy = 38;
    buf.ellipse(ox + 9, oy + 20, 7, 2, withAlpha(PAL.shadowHex, 0.38), true);
    buf.rect(ox + 2, oy + 2, 14, 17, PAL.woodBase);
    buf.rect(ox + 3, oy + 3, 12, 14, "#23362f");
    buf.rect(ox + 5, oy + 5, 8, 1, PAL.goldText);
    buf.rect(ox + 5, oy + 8, 5, 1, PAL.creamHi);
    buf.rect(ox + 11, oy + 8, 2, 1, PAL.ochreHi);
    buf.rect(ox + 5, oy + 11, 5, 1, PAL.creamHi);
    buf.rect(ox + 11, oy + 11, 2, 1, PAL.ochreHi);
    buf.rect(ox + 5, oy + 14, 6, 1, PAL.bougHi);
  }

  // --- 14. char_student_a (0, 88, 36, 32) & char_student_b (44, 88, 36, 32) ---
  drawStudent(buf, 0, 88, 0, "a");
  drawStudent(buf, 18, 88, 1, "a");
  drawStudent(buf, 44, 88, 0, "b");
  drawStudent(buf, 62, 88, 1, "b");

  return buf;
}
