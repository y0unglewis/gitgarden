import { PixelBuffer, withAlpha } from "./canvas-buffer";
import { PAL } from "./palette";

/**
 * Phase 1.1 Vietnamese Neighborhood Expansion Props & Characters Sheet (256 x 160).
 * - Xe bánh mì (open + closed tarpaulin)
 * - Stacked beverage crates, hanging plastic baskets, mechanic repair tools
 * - Wall-mounted electric fan (2f), sleeping golden dog (`chó vàng`, 2f)
 * - Street sign `HẺM 18`, rooftop Yagi antenna, foreground tropical planter
 * - Bánh mì vendor (2f), mechanic (2f), festive alley garland (2f)
 */

export function buildNeighborhoodPropsSheet(): PixelBuffer {
  const buf = new PixelBuffer(256, 160);

  // --- 1. xe_banh_mi (0, 0, 44, 42) ---
  {
    const ox = 0, oy = 0;
    buf.ellipse(ox + 22, oy + 39, 19, 3, withAlpha(PAL.shadowHex, 0.44), true);

    // Spoked cart wheels
    for (const wx of [ox + 10, ox + 32]) {
      buf.ellipse(wx, oy + 35, 5, 5, PAL.tireDark);
      buf.ellipse(wx, oy + 35, 3, 3, PAL.steelMid);
      buf.ellipse(wx, oy + 35, 2, 2, "#24262c");
      buf.set(wx, oy + 35, PAL.steelHi);
    }

    // Stainless lower body & red painted front band
    buf.rect(ox + 4, oy + 20, 36, 14, PAL.steelBase);
    buf.outlineRect(ox + 4, oy + 20, 36, 14, PAL.steelShade);
    buf.rect(ox + 6, oy + 23, 32, 9, PAL.signRedBase);
    buf.outlineRect(ox + 6, oy + 23, 32, 9, PAL.goldShade);
    buf.drawPixelText("BÁNH MÌ", ox + 7, oy + 25, PAL.goldText, PAL.signRedDark, 0);

    // Glass upper display cabinet full of golden baguettes & green herbs
    buf.rect(ox + 6, oy + 10, 32, 10, "#9ab6bf");
    buf.outlineRect(ox + 6, oy + 10, 32, 10, PAL.steelMid);
    buf.rect(ox + 7, oy + 11, 30, 8, "#3e5359");
    // Stacked golden baguettes (`ổ bánh mì`)
    for (const bx of [ox + 9, ox + 17, ox + 25]) {
      buf.rect(bx, oy + 14, 6, 4, PAL.breadBase);
      buf.rect(bx, oy + 14, 6, 1, PAL.breadHi);
      buf.set(bx + 2, oy + 15, PAL.breadShade);
    }
    // Herbs & chili jar on right
    buf.rect(ox + 33, oy + 13, 3, 5, PAL.leafBase);
    buf.line(ox + 8, oy + 12, ox + 12, oy + 18, "#cbe4eb");

    // Striped mini canopy poles & awning roof
    buf.rect(ox + 5, oy + 4, 2, 16, PAL.steelMid);
    buf.rect(ox + 37, oy + 4, 2, 16, PAL.steelMid);
    for (let px = 0; px < 40; px++) {
      const red = Math.floor(px / 5) % 2 === 0;
      buf.rect(ox + 2 + px, oy + 2, 1, 4, red ? PAL.signRedBase : PAL.creamBase);
      buf.set(ox + 2 + px, oy + 2, red ? PAL.signRedHi : PAL.creamHi);
    }
    // Push handle on left
    buf.rect(ox + 1, oy + 20, 4, 2, PAL.steelShade);
  }

  // --- 2. xe_banh_mi_closed (52, 4, 44, 38) — covered tarpaulin cart for Quiet state ---
  {
    const ox = 52, oy = 4;
    buf.ellipse(ox + 22, oy + 35, 19, 3, withAlpha(PAL.shadowHex, 0.42), true);
    for (const wx of [ox + 10, ox + 32]) {
      buf.ellipse(wx, oy + 31, 5, 5, PAL.tireDark);
      buf.ellipse(wx, oy + 31, 2, 2, PAL.steelMid);
    }
    // Blue-grey plastic tarp draped neatly over parked cart
    buf.rect(ox + 4, oy + 6, 36, 24, "#4b6982");
    buf.rect(ox + 5, oy + 5, 34, 4, "#6c8ea8");
    buf.rect(ox + 4, oy + 28, 36, 3, "#2f4457");
    buf.outlineRect(ox + 4, oy + 6, 36, 24, PAL.outCool);
    // Soft tarp folds
    buf.line(ox + 14, oy + 8, ox + 12, oy + 28, "#3a5369");
    buf.line(ox + 28, oy + 8, ox + 30, oy + 28, "#3a5369");
  }

  // --- 3. beverage_crates (104, 0, 24, 22) ---
  {
    const ox = 104, oy = 0;
    buf.ellipse(ox + 12, oy + 20, 11, 2, withAlpha(PAL.shadowHex, 0.42), true);
    // Lower yellow plastic crate
    buf.rect(ox + 2, oy + 11, 20, 9, PAL.crateYellowBase);
    buf.outlineRect(ox + 2, oy + 11, 20, 9, PAL.crateYellowShade);
    buf.rect(ox + 2, oy + 11, 20, 1, PAL.crateYellowHi);
    buf.rect(ox + 5, oy + 14, 14, 3, PAL.crateYellowShade);
    // Upper red crate filled with glass bottle caps
    buf.rect(ox + 4, oy + 4, 16, 8, PAL.signRedBase);
    buf.outlineRect(ox + 4, oy + 4, 16, 8, PAL.signRedDark);
    buf.rect(ox + 4, oy + 4, 16, 1, PAL.signRedHi);
    for (let bx = ox + 6; bx < ox + 18; bx += 4) {
      buf.rect(bx, oy + 2, 2, 3, PAL.leafBase);
      buf.set(bx, oy + 2, PAL.creamHi);
    }
  }

  // --- 4. hanging_baskets (136, 0, 28, 18) ---
  {
    const ox = 136, oy = 0;
    buf.rect(ox + 2, oy + 1, 24, 1, PAL.ironBase);
    const colors = [PAL.stoolRedBase, PAL.crateYellowBase, PAL.stoolBlueBase, PAL.crateGreenBase];
    colors.forEach((col, i) => {
      const bx = ox + 2 + i * 6;
      buf.rect(bx + 2, oy + 2, 1, 3, PAL.ironShade);
      buf.rect(bx, oy + 5, 5, 7, col);
      buf.rect(bx + 1, oy + 6, 3, 2, PAL.creamHi);
      buf.outlineRect(bx, oy + 5, 5, 7, PAL.outWarm);
    });
  }

  // --- 5. repair_tools_prop (172, 0, 28, 22) ---
  {
    const ox = 172, oy = 0;
    buf.ellipse(ox + 14, oy + 20, 12, 2, withAlpha(PAL.shadowHex, 0.4), true);
    // Leaning spare motorbike tire
    buf.ellipse(ox + 20, oy + 12, 7, 8, PAL.tireDark);
    buf.ellipse(ox + 20, oy + 12, 5, 6, PAL.tireBase);
    buf.ellipse(ox + 20, oy + 12, 3, 4, "#1c1f26");
    // Red metal mechanic toolbox
    buf.rect(ox + 2, oy + 10, 13, 9, PAL.signRedBase);
    buf.outlineRect(ox + 2, oy + 10, 13, 9, PAL.signRedDark);
    buf.rect(ox + 3, oy + 11, 11, 2, PAL.signRedHi);
    buf.rect(ox + 6, oy + 8, 5, 2, PAL.steelHi);
    buf.rect(ox + 7, oy + 14, 3, 2, PAL.steelBase);
  }

  // --- 6. wall_fan_mounted (208, 0, 28, 16) — 2 frames of 14x16 ---
  for (let frame = 0; frame < 2; frame++) {
    const ox = 208 + frame * 14, oy = 0;
    buf.rect(ox + 5, oy + 11, 4, 4, PAL.steelMid);
    buf.ellipse(ox + 7, oy + 6, 5, 5, PAL.steelShade);
    buf.ellipse(ox + 7, oy + 6, 4, 4, "#2f3d42");
    if (frame === 0) {
      buf.rect(ox + 6, oy + 3, 2, 6, PAL.fanBlue);
      buf.rect(ox + 4, oy + 5, 6, 2, PAL.fanBlue);
    } else {
      buf.line(ox + 4, oy + 3, ox + 10, oy + 9, PAL.fanBlue);
      buf.line(ox + 10, oy + 3, ox + 4, oy + 9, PAL.fanBlue);
    }
    buf.set(ox + 7, oy + 6, PAL.creamHi);
  }

  // --- 7. sleeping_dog (0, 52, 44, 14) — 2 frames of 22x14 (`chó vàng`) ---
  for (let frame = 0; frame < 2; frame++) {
    const ox = frame * 22, oy = 52;
    const breath = frame === 1 ? -1 : 0;
    buf.ellipse(ox + 11, oy + 12, 9, 2, withAlpha(PAL.shadowHex, 0.4), true);
    // Warm curled body
    buf.ellipse(ox + 11, oy + 8, 8, 4, PAL.dogBase);
    buf.ellipse(ox + 11, oy + 7 + breath, 7, 3, PAL.dogHi);
    buf.rect(ox + 8, oy + 10, 8, 1, PAL.dogShade);
    // Resting snout & floppy ears
    buf.ellipse(ox + 5, oy + 8, 4, 3, PAL.dogBase);
    buf.rect(ox + 2, oy + 7, 3, 2, PAL.dogShade);
    buf.set(ox + 1, oy + 8, PAL.dogDark); // nose
    buf.set(ox + 4, oy + 7, PAL.outWarm); // closed eye
    buf.rect(ox + 5, oy + 4, 2, 3, PAL.dogShade); // ear
    // Curled tail
    buf.rect(ox + 17, oy + 7, 3, 2, PAL.dogShade);
  }

  // --- 8. street_sign_hem (52, 52, 20, 12) ---
  {
    const ox = 52, oy = 52;
    buf.rect(ox, oy, 20, 12, "#1e4473");
    buf.outlineRect(ox, oy, 20, 12, PAL.creamHi);
    buf.drawPixelText("H18", ox + 3, oy + 3, PAL.creamHi, undefined, 1);
  }

  // --- 9. rooftop_antenna (80, 50, 20, 26) ---
  {
    const ox = 80, oy = 50;
    buf.rect(ox + 9, oy + 2, 2, 24, PAL.zincShade);
    buf.rect(ox + 9, oy + 2, 1, 24, PAL.zincHi);
    buf.line(ox + 2, oy + 6, ox + 17, oy + 6, PAL.steelBase);
    buf.line(ox + 4, oy + 10, ox + 15, oy + 10, PAL.steelBase);
    buf.line(ox + 6, oy + 14, ox + 13, oy + 14, PAL.steelMid);
    buf.set(ox + 9, oy + 1, PAL.steelHi);
  }

  // --- 10. foreground_planter (112, 48, 36, 26) ---
  {
    const ox = 112, oy = 48;
    buf.ellipse(ox + 18, oy + 24, 17, 2, withAlpha(PAL.shadowHex, 0.42), true);
    // Low weathered concrete planter box
    buf.rect(ox + 2, oy + 14, 32, 10, PAL.concMid);
    buf.rect(ox + 2, oy + 14, 32, 2, PAL.concHi);
    buf.rect(ox + 2, oy + 22, 32, 2, PAL.concDeep);
    buf.outlineRect(ox + 2, oy + 14, 32, 10, PAL.outCool);
    // Dense tropical leaves & pink blooms
    for (const [lx, ly, r] of [[8, 12, 6], [16, 10, 7], [24, 11, 6], [30, 12, 5]] as const) {
      buf.ellipse(ox + lx, oy + ly, r, 5, PAL.leafDark);
      buf.ellipse(ox + lx, oy + ly - 1, r - 1, 4, PAL.leafBase);
      buf.ellipse(ox + lx - 1, oy + ly - 2, Math.max(2, r - 3), 2, PAL.leafHi);
    }
    for (const [bx, by] of [[10, 8], [18, 7], [26, 9], [14, 11], [22, 12]] as const) {
      buf.rect(ox + bx, oy + by, 2, 2, PAL.bougBase);
      buf.set(ox + bx, oy + by, PAL.bougHi);
    }
  }

  // --- 11. char_banhmi_vendor (0, 88, 36, 32) — 2 frames of 18x32 ---
  for (let frame = 0; frame < 2; frame++) {
    const ox = frame * 18, oy = 88;
    const bob = frame === 1 ? 1 : 0;
    buf.ellipse(ox + 9, oy + 30, 6, 2, withAlpha(PAL.shadowHex, 0.4), true);
    buf.rect(ox + 6, oy + 22, 3, 7, "#3a404a");
    buf.rect(ox + 10, oy + 22, 3, 7, "#2d323b");
    buf.rect(ox + 5, oy + 29, 4, 2, PAL.woodDark);
    buf.rect(ox + 10, oy + 29, 4, 2, PAL.woodDark);
    // Shirt & warm red apron
    buf.rect(ox + 5, oy + 12 + bob, 9, 10, PAL.creamBase);
    buf.rect(ox + 6, oy + 14 + bob, 7, 10, PAL.signRedBase);
    buf.rect(ox + 6, oy + 14 + bob, 2, 9, PAL.signRedHi);
    // Arms holding baguette tongs
    buf.rect(ox + 3, oy + 13 + bob, 2, 6, PAL.skinBase);
    buf.rect(ox + 14, oy + 13 + bob - frame, 2, 6, PAL.skinBase);
    buf.rect(ox + 15, oy + 11 + bob - frame, 3, 2, PAL.breadBase);
    // Head + visor cap
    buf.rect(ox + 6, oy + 5 + bob, 7, 6, PAL.skinBase);
    buf.rect(ox + 6, oy + 5 + bob, 2, 5, PAL.skinHi);
    buf.set(ox + 8, oy + 8 + bob, PAL.outWarm);
    buf.set(ox + 11, oy + 8 + bob, PAL.outWarm);
    buf.rect(ox + 5, oy + 2 + bob, 9, 3, PAL.signRedShade);
    buf.rect(ox + 3, oy + 4 + bob, 13, 2, PAL.signRedHi);
  }

  // --- 12. char_mechanic (44, 88, 36, 32) — 2 frames of 18x32 ---
  for (let frame = 0; frame < 2; frame++) {
    const ox = 44 + frame * 18, oy = 88;
    const bob = frame === 1 ? 1 : 0;
    buf.ellipse(ox + 9, oy + 30, 6, 2, withAlpha(PAL.shadowHex, 0.4), true);
    buf.rect(ox + 6, oy + 22, 3, 7, "#27303d");
    buf.rect(ox + 10, oy + 22, 3, 7, "#1e2530");
    buf.rect(ox + 5, oy + 29, 4, 2, PAL.outCool);
    buf.rect(ox + 10, oy + 29, 4, 2, PAL.outCool);
    // Faded indigo mechanic shirt
    buf.rect(ox + 5, oy + 12 + bob, 9, 10, "#3b5875");
    buf.rect(ox + 5, oy + 12 + bob, 2, 9, "#5b7d9e");
    buf.rect(ox + 3, oy + 13 + bob, 2, 6, PAL.skinBase);
    buf.rect(ox + 14, oy + 13 + bob - frame, 2, 6, PAL.skinBase);
    buf.rect(ox + 15, oy + 10 + bob - frame, 2, 4, PAL.steelHi); // wrench
    // Head + dark cap
    buf.rect(ox + 6, oy + 5 + bob, 7, 6, PAL.skinBase);
    buf.rect(ox + 6, oy + 5 + bob, 2, 5, PAL.skinHi);
    buf.set(ox + 8, oy + 8 + bob, PAL.outWarm);
    buf.set(ox + 11, oy + 8 + bob, PAL.outWarm);
    buf.rect(ox + 5, oy + 2 + bob, 9, 3, "#2a3545");
    buf.rect(ox + 6, oy + 4 + bob, 10, 1, "#44546b");
  }

  // --- 13. streak_alley_garland (96, 88, 74, 32) — 2 vertical frames of 74x16 ---
  for (let frame = 0; frame < 2; frame++) {
    const ox = 96, oy = 88 + frame * 16;
    for (let px = 0; px < 74; px++) {
      const sag = Math.round(Math.sin((px / 73) * Math.PI) * 5);
      buf.set(ox + px, oy + 2 + sag, PAL.outCool);
      if (px > 4 && px < 70 && px % 11 === 0) {
        const bright = (Math.floor(px / 11) + frame) % 2 === 0;
        buf.rect(ox + px, oy + 4 + sag, 2, 3, bright ? PAL.warmCore : PAL.warmGlow);
      }
    }
  }

  return buf;
}
