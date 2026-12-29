import { PixelBuffer, withAlpha } from "./canvas-buffer";
import { PAL } from "./palette";

/**
 * Original Vietnamese Everyday Vehicles Sprite Sheet (256 x 128).
 * - Classic step-through motorbikes (maroon, green, navy) — 40x26
 * - Classic city scooters (cream, mint) — 38x26
 * - Utility bicycles (blue, red) — 36x24
 * Note: Original silhouettes inspired by Southern Vietnam street life, no commercial logos.
 */

function drawSpokedWheel(buf: PixelBuffer, cx: number, cy: number, r: number): void {
  buf.ellipse(cx, cy, r, r, PAL.tireDark);
  buf.ellipse(cx, cy, r - 1, r - 1, PAL.tireBase);
  buf.ellipse(cx, cy, r - 2, r - 2, "#1c1f26");
  // Chrome rim & spokes
  buf.ellipse(cx, cy, Math.max(1, r - 2), Math.max(1, r - 2), PAL.steelMid);
  buf.ellipse(cx, cy, Math.max(1, r - 3), Math.max(1, r - 3), "#23262e");
  buf.set(cx - (r - 2), cy, PAL.steelHi);
  buf.set(cx + (r - 2), cy, PAL.steelHi);
  buf.set(cx, cy - (r - 2), PAL.steelHi);
  buf.set(cx, cy + (r - 2), PAL.steelHi);
  buf.rect(cx - 1, cy - 1, 2, 2, PAL.steelBase);
}

function drawStepThroughMotorbike(
  buf: PixelBuffer,
  ox: number,
  oy: number,
  hi: string,
  base: string,
  shade: string,
): void {
  // Grounded contact shadow
  buf.ellipse(ox + 20, oy + 23, 17, 3, withAlpha(PAL.shadowHex, 0.44), true);

  // Spoked wheels
  drawSpokedWheel(buf, ox + 9, oy + 19, 5);
  drawSpokedWheel(buf, ox + 30, oy + 19, 5);

  // Chrome exhaust pipe along bottom side
  buf.rect(ox + 15, oy + 19, 15, 2, PAL.steelBase);
  buf.rect(ox + 15, oy + 19, 15, 1, PAL.steelHi);
  buf.rect(ox + 29, oy + 18, 4, 3, PAL.steelShade);
  buf.rect(ox + 33, oy + 19, 1, 1, PAL.tireDark);

  // Rear shock absorber & mudguard
  buf.line(ox + 26, oy + 13, ox + 30, oy + 19, PAL.steelBase);
  buf.rect(ox + 25, oy + 12, 11, 3, base);
  buf.rect(ox + 26, oy + 12, 9, 1, hi);
  buf.rect(ox + 35, oy + 13, 2, 2, PAL.signRedHi); // taillight

  // Rear metal carrier rack
  buf.rect(ox + 32, oy + 10, 6, 1, PAL.steelHi);
  buf.line(ox + 33, oy + 10, ox + 32, oy + 13, PAL.steelShade);

  // Underbone central frame & dark engine block
  buf.rect(ox + 13, oy + 14, 13, 5, shade);
  buf.rect(ox + 17, oy + 16, 7, 4, PAL.steelShade);
  buf.rect(ox + 18, oy + 17, 5, 2, PAL.steelBase);
  buf.rect(ox + 15, oy + 14, 10, 1, PAL.outCool);

  // Kickstand resting on pavement
  buf.line(ox + 19, oy + 20, ox + 17, oy + 24, PAL.ironBase);

  // Curved cream front leg shield (classic step-through fairing)
  buf.rect(ox + 10, oy + 9, 6, 9, PAL.creamBase);
  buf.rect(ox + 10, oy + 9, 2, 9, PAL.creamHi);
  buf.rect(ox + 14, oy + 10, 2, 8, PAL.creamShade);
  buf.rect(ox + 8, oy + 14, 5, 2, base); // front fender

  // Painted curved seat saddle
  buf.rect(ox + 17, oy + 9, 15, 4, PAL.outWarm);
  buf.rect(ox + 18, oy + 9, 13, 2, "#3d332f");
  buf.rect(ox + 19, oy + 9, 10, 1, "#574a44");

  // Front steering column, headlight cowl, handlebar & mirror
  buf.rect(ox + 9, oy + 4, 6, 5, base);
  buf.rect(ox + 10, oy + 4, 4, 1, hi);
  buf.rect(ox + 7, oy + 6, 3, 3, PAL.creamHi); // headlight glass
  buf.rect(ox + 11, oy + 3, 4, 1, PAL.steelHi); // handlebar
  buf.rect(ox + 14, oy + 3, 2, 1, PAL.tireDark); // grip
  // Side mirror stalk
  buf.line(ox + 12, oy + 3, ox + 14, oy + 0, PAL.steelMid);
  buf.rect(ox + 14, oy + 0, 2, 2, PAL.steelHi);
}

function drawCityScooter(
  buf: PixelBuffer,
  ox: number,
  oy: number,
  hi: string,
  base: string,
  shade: string,
): void {
  // Grounded contact shadow
  buf.ellipse(ox + 19, oy + 23, 16, 3, withAlpha(PAL.shadowHex, 0.44), true);

  // Smaller scooter tires
  drawSpokedWheel(buf, ox + 9, oy + 20, 4);
  drawSpokedWheel(buf, ox + 28, oy + 20, 4);

  // Rounded rear body panel
  buf.rect(ox + 19, oy + 11, 15, 8, base);
  buf.rect(ox + 20, oy + 11, 12, 2, hi);
  buf.rect(ox + 21, oy + 18, 12, 1, shade);
  buf.ellipse(ox + 32, oy + 15, 3, 4, base);
  buf.rect(ox + 34, oy + 13, 1, 2, PAL.signRedHi); // taillight

  // Flat step-through floorboard
  buf.rect(ox + 11, oy + 17, 10, 3, PAL.tireBase);
  buf.rect(ox + 12, oy + 17, 8, 1, PAL.tireHi);

  // Curved front apron
  buf.rect(ox + 7, oy + 8, 7, 10, base);
  buf.rect(ox + 8, oy + 8, 2, 9, hi);
  buf.rect(ox + 12, oy + 9, 2, 9, shade);
  buf.rect(ox + 5, oy + 15, 5, 3, base);
  buf.rect(ox + 6, oy + 15, 3, 1, hi);

  // Tan vintage leather seat
  buf.rect(ox + 18, oy + 8, 13, 4, PAL.woodBase);
  buf.rect(ox + 19, oy + 8, 11, 1, PAL.woodHi);
  buf.rect(ox + 19, oy + 11, 11, 1, PAL.woodDark);

  // Handlebar fairing & round headlight
  buf.rect(ox + 8, oy + 4, 6, 4, base);
  buf.rect(ox + 9, oy + 4, 4, 1, hi);
  buf.rect(ox + 6, oy + 5, 3, 3, PAL.creamHi);
  buf.rect(ox + 12, oy + 3, 3, 1, PAL.woodDark);
  // Mirror
  buf.line(ox + 11, oy + 3, ox + 13, oy + 0, PAL.steelBase);
  buf.rect(ox + 13, oy + 0, 2, 2, PAL.steelHi);

  // Chrome muffler tip
  buf.rect(ox + 26, oy + 20, 7, 2, PAL.steelBase);
  buf.rect(ox + 26, oy + 20, 7, 1, PAL.steelHi);
}

function drawUtilityBicycle(
  buf: PixelBuffer,
  ox: number,
  oy: number,
  hi: string,
  base: string,
  shade: string,
): void {
  buf.ellipse(ox + 18, oy + 21, 15, 3, withAlpha(PAL.shadowHex, 0.36), true);

  // Thin bicycle wheels
  for (const cx of [ox + 8, ox + 28]) {
    buf.ellipse(cx, oy + 17, 5, 5, PAL.tireDark);
    buf.ellipse(cx, oy + 17, 4, 4, PAL.steelMid);
    buf.ellipse(cx, oy + 17, 3, 3, [0, 0, 0, 0]);
    buf.set(cx, oy + 17, PAL.steelHi);
    buf.set(cx - 2, oy + 17, PAL.steelBase);
    buf.set(cx + 2, oy + 17, PAL.steelBase);
    buf.set(cx, oy + 15, PAL.steelBase);
    buf.set(cx, oy + 19, PAL.steelBase);
  }

  // Step-through frame tubes
  buf.line(ox + 8, oy + 17, ox + 11, oy + 7, base); // fork
  buf.line(ox + 11, oy + 9, ox + 17, oy + 16, base); // down tube
  buf.line(ox + 17, oy + 16, ox + 23, oy + 8, shade); // seat tube
  buf.line(ox + 17, oy + 16, ox + 28, oy + 17, shade); // chain stay
  buf.line(ox + 23, oy + 11, ox + 28, oy + 17, base); // seat stay

  // Chain guard & pedal
  buf.rect(ox + 16, oy + 16, 4, 2, PAL.steelMid);
  buf.set(ox + 18, oy + 19, PAL.tireDark);

  // Rear metal rack
  buf.rect(ox + 24, oy + 11, 8, 1, PAL.steelHi);
  buf.line(ox + 25, oy + 11, ox + 28, oy + 17, PAL.steelMid);

  // Seat saddle
  buf.rect(ox + 21, oy + 6, 5, 2, PAL.woodDark);
  buf.rect(ox + 21, oy + 6, 5, 1, PAL.woodHi);

  // Handlebars
  buf.rect(ox + 10, oy + 4, 5, 1, PAL.steelHi);
  buf.rect(ox + 14, oy + 4, 2, 1, PAL.tireDark);

  // Iconic front wire market basket
  buf.rect(ox + 4, oy + 6, 6, 5, PAL.steelShade);
  buf.rect(ox + 5, oy + 7, 4, 3, [0, 0, 0, 0]);
  buf.rect(ox + 4, oy + 6, 6, 1, PAL.steelHi);
  buf.rect(ox + 7, oy + 7, 1, 3, PAL.steelMid);
  buf.rect(ox + 5, oy + 8, 4, 1, PAL.steelMid);
}

export function buildVehiclesSheet(): PixelBuffer {
  const buf = new PixelBuffer(256, 128);

  // Row 0: Classic step-through motorbikes (40x26)
  drawStepThroughMotorbike(buf, 0, 0, PAL.motoMaroonHi, PAL.motoMaroon, PAL.motoMaroonShade);
  drawStepThroughMotorbike(buf, 48, 0, PAL.motoGreenHi, PAL.motoGreen, PAL.motoGreenShade);
  drawStepThroughMotorbike(buf, 96, 0, PAL.motoNavyHi, PAL.motoNavy, PAL.motoNavyShade);

  // Row 1: City scooters (38x26)
  drawCityScooter(buf, 0, 34, PAL.scooterCreamHi, PAL.scooterCream, PAL.scooterCreamShade);
  drawCityScooter(buf, 48, 34, PAL.scooterMintHi, PAL.scooterMint, PAL.scooterMintShade);

  // Row 2: Utility bicycles (36x24)
  drawUtilityBicycle(buf, 0, 68, PAL.stoolBlueHi, PAL.stoolBlueBase, PAL.stoolBlueShade);
  drawUtilityBicycle(buf, 48, 68, PAL.signRedHi, PAL.signRedBase, PAL.signRedShade);

  return buf;
}
