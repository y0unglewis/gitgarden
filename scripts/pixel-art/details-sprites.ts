import { PixelBuffer, withAlpha } from "./canvas-buffer";
import { PAL } from "./palette";

/**
 * Small Vietnamese Environmental Details Sprite Sheet (192 x 96).
 * Sleeping tabby cat (2 frames), flowerpots (bougainvillea, fern, terracotta),
 * red-gold tear-off wall calendar (`lịch bloc`), hanging lantern (2 frames),
 * hanging tungsten bulb (2 frames), green plastic alley trash bin.
 */

export function buildDetailsSheet(): PixelBuffer {
  const buf = new PixelBuffer(192, 96);

  // --- 1. sleeping_cat (0, 0, 36, 12) — 2 frames of 18x12 ---
  for (let frame = 0; frame < 2; frame++) {
    const ox = frame * 18, oy = 0;
    const breath = frame === 1 ? -1 : 0;
    buf.ellipse(ox + 9, oy + 10, 7, 2, withAlpha(PAL.shadowHex, 0.4), true);
    // Curled orange tabby body
    buf.ellipse(ox + 9, oy + 7, 7, 4 + (frame === 1 ? 0 : 0), PAL.catBase);
    buf.ellipse(ox + 9, oy + 6 + breath, 6, 3, PAL.catHi);
    // Stripes
    buf.rect(ox + 8, oy + 4 + breath, 1, 3, PAL.catStripe);
    buf.rect(ox + 11, oy + 4 + breath, 1, 4, PAL.catStripe);
    buf.rect(ox + 13, oy + 6, 1, 3, PAL.catStripe);
    // Resting head & ears on left
    buf.ellipse(ox + 4, oy + 6, 3, 3, PAL.catBase);
    buf.set(ox + 3, oy + 5, PAL.catCream);
    buf.set(ox + 2, oy + 3, PAL.catStripe); // left ear
    buf.set(ox + 5, oy + 3, PAL.catStripe); // right ear
    // Closed sleeping eye
    buf.set(ox + 3, oy + 6, PAL.outWarm);
    // Curled tail hugging front
    buf.rect(ox + 6, oy + 9, 7, 1, PAL.catStripe);
    buf.set(ox + 14, oy + 8, PAL.catCream);
  }

  // --- 2. flowerpot_bougainvillea (44, 0, 18, 24) ---
  {
    const ox = 44, oy = 0;
    buf.ellipse(ox + 9, oy + 22, 6, 2, withAlpha(PAL.shadowHex, 0.4), true);
    // Terracotta pot
    buf.rect(ox + 5, oy + 14, 8, 8, PAL.brickBase);
    buf.rect(ox + 5, oy + 14, 2, 8, PAL.brickHi);
    buf.rect(ox + 11, oy + 14, 2, 8, PAL.brickDark);
    buf.rect(ox + 4, oy + 13, 10, 2, PAL.brickHi);
    buf.rect(ox + 5, oy + 21, 8, 1, PAL.outWarm);
    // Dense leafy bush + hot-pink bougainvillea blooms
    buf.ellipse(ox + 9, oy + 8, 7, 6, PAL.leafDark);
    buf.ellipse(ox + 8, oy + 7, 6, 5, PAL.leafBase);
    buf.ellipse(ox + 7, oy + 5, 4, 3, PAL.leafHi);
    for (const [bx, by] of [[4, 6], [7, 4], [11, 5], [13, 8], [6, 9], [10, 10], [8, 7]] as const) {
      buf.rect(ox + bx, oy + by, 2, 2, PAL.bougBase);
      buf.set(ox + bx, oy + by, PAL.bougHi);
    }
  }

  // --- 3. flowerpot_fern (68, 0, 16, 20) ---
  {
    const ox = 68, oy = 0;
    buf.ellipse(ox + 8, oy + 18, 5, 2, withAlpha(PAL.shadowHex, 0.38), true);
    buf.rect(ox + 4, oy + 12, 8, 6, PAL.creamShade);
    buf.rect(ox + 4, oy + 12, 2, 6, PAL.creamBase);
    buf.rect(ox + 3, oy + 11, 10, 2, PAL.creamHi);
    buf.outlineRect(ox + 4, oy + 12, 8, 6, PAL.outWarm);
    // Spreading tropical fern fronds
    buf.line(ox + 8, oy + 11, ox + 2, oy + 5, PAL.leafBase);
    buf.line(ox + 8, oy + 11, ox + 14, oy + 4, PAL.leafBase);
    buf.line(ox + 8, oy + 11, ox + 8, oy + 2, PAL.leafHi);
    buf.line(ox + 8, oy + 11, ox + 4, oy + 8, PAL.leafDark);
    buf.line(ox + 8, oy + 11, ox + 12, oy + 8, PAL.leafDark);
    for (const [lx, ly] of [[3, 4], [6, 3], [11, 3], [13, 5], [5, 7], [11, 6]] as const) {
      buf.rect(ox + lx, oy + ly, 2, 2, PAL.leafHi);
    }
  }

  // --- 4. flowerpot_terracotta (92, 0, 14, 18) ---
  {
    const ox = 92, oy = 0;
    buf.ellipse(ox + 7, oy + 16, 5, 2, withAlpha(PAL.shadowHex, 0.38), true);
    buf.rect(ox + 3, oy + 10, 8, 6, PAL.brickBase);
    buf.rect(ox + 3, oy + 10, 2, 6, PAL.brickHi);
    buf.rect(ox + 2, oy + 9, 10, 2, PAL.brickHi);
    buf.rect(ox + 4, oy + 15, 6, 1, PAL.brickDark);
    // Upright green snake-plant / aloe blades
    buf.rect(ox + 6, oy + 2, 2, 7, PAL.leafBase);
    buf.set(ox + 6, oy + 2, PAL.leafHi);
    buf.rect(ox + 4, oy + 4, 2, 5, PAL.leafDark);
    buf.rect(ox + 8, oy + 3, 2, 6, PAL.leafHi);
  }

  // --- 5. wall_calendar (114, 0, 10, 14) — classic Vietnamese `lịch bloc` ---
  {
    const ox = 114, oy = 0;
    buf.rect(ox + 1, oy + 1, 8, 12, PAL.signRedBase);
    buf.rect(ox + 1, oy + 1, 8, 5, PAL.signRedHi);
    buf.outlineRect(ox + 1, oy + 1, 8, 12, PAL.outWarm);
    // Gold hanging header ring
    buf.rect(ox + 4, oy, 2, 2, PAL.goldText);
    buf.set(ox + 3, oy + 3, PAL.goldText);
    buf.set(ox + 6, oy + 3, PAL.goldText);
    // White tear-off day page with bold red number stroke
    buf.rect(ox + 2, oy + 6, 6, 6, PAL.creamHi);
    buf.rect(ox + 4, oy + 7, 2, 4, PAL.signRedBase);
    buf.set(ox + 3, oy + 8, PAL.signRedBase);
    buf.rect(ox + 2, oy + 12, 6, 1, PAL.creamShade);
  }

  // --- 6. hanging_lantern (132, 0, 28, 20) — 2 frames of 14x20 ---
  for (let frame = 0; frame < 2; frame++) {
    const ox = 132 + frame * 14, oy = 0;
    const sway = frame === 1 ? 1 : 0;
    // Cord
    buf.rect(ox + 6, oy, 1, 4, PAL.outWarm);
    // Top gold cap
    buf.rect(ox + 4 + sway, oy + 4, 5, 2, PAL.goldShade);
    buf.rect(ox + 5 + sway, oy + 4, 3, 1, PAL.goldText);
    // Glowing silk lantern body
    buf.ellipse(ox + 6 + sway, oy + 9, 4, 4, PAL.signRedBase);
    buf.ellipse(ox + 6 + sway, oy + 9, 3, 3, frame === 1 ? PAL.warmGlow : PAL.signRedHi);
    buf.rect(ox + 5 + sway, oy + 8, 2, 2, PAL.warmCore);
    // Bottom gold cap & tassel
    buf.rect(ox + 4 + sway, oy + 13, 5, 2, PAL.goldShade);
    buf.rect(ox + 6 + sway, oy + 15, 1, 4, PAL.signRedBase);
    buf.set(ox + 6 + sway, oy + 18, PAL.goldText);
  }

  // --- 7. hanging_bulb (164, 0, 20, 14) — 2 frames of 10x14 ---
  for (let frame = 0; frame < 2; frame++) {
    const ox = 164 + frame * 10, oy = 0;
    buf.rect(ox + 4, oy, 1, 5, PAL.outCool);
    buf.rect(ox + 3, oy + 5, 3, 2, PAL.steelMid);
    buf.rect(ox + 3, oy + 7, 3, 3, frame === 1 ? PAL.warmCore : PAL.warmGlow);
    buf.set(ox + 4, oy + 10, PAL.warmAmber);
    buf.set(ox + 4, oy + 8, PAL.creamHi);
  }

  // --- 8. trash_bin (0, 32, 16, 20) ---
  {
    const ox = 0, oy = 32;
    buf.ellipse(ox + 8, oy + 18, 6, 2, withAlpha(PAL.shadowHex, 0.4), true);
    // Small green molded alley waste bin
    buf.rect(ox + 3, oy + 6, 10, 12, PAL.shutterBase);
    buf.rect(ox + 3, oy + 6, 2, 12, PAL.shutterHi);
    buf.rect(ox + 11, oy + 6, 2, 12, PAL.shutterDeep);
    buf.outlineRect(ox + 3, oy + 6, 10, 12, PAL.outGreen);
    // Slightly ajar rim lid
    buf.rect(ox + 2, oy + 4, 12, 3, PAL.shutterHi);
    buf.rect(ox + 2, oy + 6, 12, 1, PAL.shutterDeep);
    buf.rect(ox + 6, oy + 3, 4, 1, PAL.shutterBase);
  }

  return buf;
}
