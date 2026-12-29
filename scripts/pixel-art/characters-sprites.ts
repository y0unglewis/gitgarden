import { PixelBuffer, withAlpha } from "./canvas-buffer";
import { PAL } from "./palette";

/**
 * Everyday Vietnamese-inspired 32-bit Character Sprites (256 x 96).
 * Crafted with rounded heads, natural shoulders, selective warm outlines,
 * hair shaping, and subtle 2-frame idle animations.
 */

function drawShadow(buf: PixelBuffer, cx: number, cy: number, rx = 6): void {
  buf.ellipse(cx, cy, rx, 2, withAlpha(PAL.shadowHex, 0.4), true);
}

/** Draw a natural rounded 32-bit pixel-art head with warm hair & subtle outline */
function drawHead(
  buf: PixelBuffer,
  cx: number,
  topY: number,
  hairColor: string,
  hairHi: string,
  options?: { longHair?: boolean; greyTop?: boolean; glasses?: boolean; faceRight?: boolean; eyesOffsetX?: number },
): void {
  // Hair crown (rounded top corners)
  buf.rect(cx - 2, topY, 5, 1, hairColor);
  buf.rect(cx - 3, topY + 1, 7, 2, hairColor);
  buf.rect(cx - 2, topY, 3, 1, options?.greyTop ? PAL.hairGrey : hairHi);
  // Side hair frame
  buf.rect(cx - 3, topY + 3, 1, 3, hairColor);
  buf.rect(cx + 3, topY + 3, 1, 3, hairColor);

  // Face skin with rounded chin
  buf.rect(cx - 2, topY + 3, 5, 4, PAL.skinBase);
  buf.rect(cx - 2, topY + 3, 2, 3, PAL.skinHi);
  buf.rect(cx + 2, topY + 4, 1, 3, PAL.skinShade);
  buf.rect(cx - 1, topY + 7, 3, 1, PAL.skinBase);
  buf.set(cx + 1, topY + 7, PAL.skinShade);

  // Optional long back hair for seated woman
  if (options?.longHair) {
    buf.rect(cx + 3, topY + 2, 2, 8, hairColor);
    buf.set(cx + 2, topY + 8, hairColor);
    buf.set(cx + 2, topY + 9, hairColor);
  }

  // Subtle dark eyes (aligned slightly toward facing side)
  const ex = options?.eyesOffsetX ?? 0;
  if (options?.glasses) {
    buf.rect(cx - 1 + ex, topY + 4, 5, 2, PAL.outCool);
    buf.set(cx + ex, topY + 5, "#cde0e6");
    buf.set(cx + 3 + ex, topY + 5, "#cde0e6");
  } else {
    buf.set(cx - 1 + ex, topY + 5, PAL.outWarm);
    buf.set(cx + 2 + ex, topY + 5, PAL.outWarm);
  }

  // Subtle rosy cheek / warm smile pixel
  buf.set(cx + ex, topY + 6, PAL.skinShade);
}

// 1. Café Owner (18x32, 2 frames) — tending coffee phin, wearing apron & rolled-sleeve shirt
function drawOwner(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  const bob = frame === 1 ? 1 : 0;
  drawShadow(buf, ox + 9, oy + 30, 6);

  // Trousers & sandals
  buf.rect(ox + 6, oy + 22, 3, 7, "#3a4554");
  buf.rect(ox + 10, oy + 22, 3, 7, "#2c3542");
  buf.rect(ox + 6, oy + 22, 1, 7, "#4d5c70");
  buf.rect(ox + 5, oy + 29, 4, 2, PAL.woodDark);
  buf.rect(ox + 10, oy + 29, 4, 2, PAL.woodDark);
  buf.set(ox + 6, oy + 29, PAL.woodBase);
  buf.set(ox + 11, oy + 29, PAL.woodBase);

  // Rounded shoulders shirt
  buf.rect(ox + 5, oy + 12 + bob, 9, 10, PAL.creamBase);
  buf.rect(ox + 6, oy + 11 + bob, 7, 1, PAL.creamHi);
  buf.rect(ox + 5, oy + 12 + bob, 2, 9, PAL.creamHi);
  buf.rect(ox + 12, oy + 13 + bob, 2, 8, PAL.creamShade);

  // Dark teal canvas café apron
  buf.rect(ox + 6, oy + 14 + bob, 7, 10, PAL.shutterMid);
  buf.rect(ox + 6, oy + 14 + bob, 2, 9, PAL.shutterBase);
  buf.rect(ox + 12, oy + 15 + bob, 1, 8, PAL.shutterDeep);
  buf.rect(ox + 7, oy + 12 + bob, 1, 2, PAL.shutterDeep);
  buf.rect(ox + 11, oy + 12 + bob, 1, 2, PAL.shutterDeep);
  buf.rect(ox + 8, oy + 19 + bob, 4, 3, PAL.shutterDeep);
  buf.rect(ox + 8, oy + 19 + bob, 4, 1, PAL.shutterHi);

  // Arms — right hand holding steel phin kettle gently
  buf.rect(ox + 3, oy + 13 + bob, 2, 6, PAL.creamShade);
  buf.rect(ox + 3, oy + 17 + bob, 2, 3, PAL.skinBase);
  buf.rect(ox + 14, oy + 12 + bob - frame, 2, 6, PAL.skinBase);
  buf.rect(ox + 14, oy + 12 + bob - frame, 2, 2, PAL.creamBase);
  // Steel pour kettle / cup
  buf.rect(ox + 15, oy + 9 + bob - frame, 3, 3, PAL.steelBase);
  buf.set(ox + 15, oy + 9 + bob - frame, PAL.steelHi);

  // Head
  drawHead(buf, ox + 9, oy + 3 + bob, PAL.hairDark, PAL.hairHi, { eyesOffsetX: 0 });
}

// 2. Seated Uncle A (18x28, 2 frames) — light blue shirt, holding iced coffee glass
function drawSeatedUncle(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  const bob = frame === 1 ? 1 : 0;
  drawShadow(buf, ox + 9, oy + 26, 6);

  // Red plastic stool underneath
  buf.rect(ox + 4, oy + 19, 10, 3, PAL.stoolRedBase);
  buf.rect(ox + 4, oy + 19, 10, 1, PAL.stoolRedHi);
  buf.rect(ox + 5, oy + 22, 2, 4, PAL.stoolRedShade);
  buf.rect(ox + 11, oy + 22, 2, 4, PAL.stoolRedDark);

  // Bent legs & sandals
  buf.rect(ox + 10, oy + 18, 5, 3, "#434852");
  buf.rect(ox + 12, oy + 21, 3, 5, PAL.skinBase);
  buf.rect(ox + 12, oy + 25, 4, 2, PAL.woodDark);
  buf.set(ox + 13, oy + 25, PAL.woodHi);

  // Relaxed light-blue polo torso
  buf.rect(ox + 4, oy + 11 + bob, 9, 8, "#7d9db8");
  buf.rect(ox + 5, oy + 10 + bob, 7, 1, "#a2bfd6");
  buf.rect(ox + 4, oy + 11 + bob, 2, 7, "#a2bfd6");
  buf.rect(ox + 11, oy + 12 + bob, 2, 7, "#56738c");
  // Collar accent
  buf.rect(ox + 8, oy + 11 + bob, 3, 2, PAL.creamBase);

  // Arm holding iced coffee glass
  buf.rect(ox + 11, oy + 12 + bob - frame, 4, 3, PAL.skinBase);
  buf.rect(ox + 14, oy + 9 + bob - frame, 3, 4, PAL.coffeeMid);
  buf.rect(ox + 14, oy + 9 + bob - frame, 2, 1, PAL.iceHi);
  buf.rect(ox + 14, oy + 12 + bob - frame, 3, 1, PAL.milkCream);

  // Head facing right with salt-and-pepper hair
  drawHead(buf, ox + 8, oy + 2 + bob, PAL.hairDark, PAL.hairGrey, { greyTop: true, eyesOffsetX: 1 });
}

// 3. Seated Woman B (18x28, 2 frames) — pastel coral blouse reading folded paper
function drawSeatedWoman(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  const bob = frame === 1 ? 1 : 0;
  drawShadow(buf, ox + 9, oy + 26, 6);

  // Blue plastic stool underneath
  buf.rect(ox + 4, oy + 19, 10, 3, PAL.stoolBlueBase);
  buf.rect(ox + 4, oy + 19, 10, 1, PAL.stoolBlueHi);
  buf.rect(ox + 5, oy + 22, 2, 4, PAL.stoolBlueShade);
  buf.rect(ox + 11, oy + 22, 2, 4, PAL.stoolBlueDark);

  // Dark trousers & feet
  buf.rect(ox + 3, oy + 18, 5, 3, "#2d2a33");
  buf.rect(ox + 3, oy + 21, 3, 5, PAL.skinBase);
  buf.rect(ox + 2, oy + 25, 4, 2, PAL.signRedShade);

  // Coral-rose blouse
  buf.rect(ox + 5, oy + 11 + bob, 8, 8, "#d4857e");
  buf.rect(ox + 6, oy + 10 + bob, 6, 1, "#ebb0a8");
  buf.rect(ox + 5, oy + 11 + bob, 2, 7, "#ebb0a8");
  buf.rect(ox + 11, oy + 12 + bob, 2, 7, "#a65e59");

  // Arms holding folded newspaper
  buf.rect(ox + 3, oy + 12 + bob, 3, 3, PAL.skinBase);
  buf.rect(ox + 0, oy + 10 + bob, 4, 6, PAL.creamHi);
  buf.rect(ox + 1, oy + 12 + bob, 2, 1, PAL.concShade);
  buf.rect(ox + 1, oy + 14 + bob, 2, 1, PAL.signRedBase);

  // Head facing left with long dark hair
  drawHead(buf, ox + 9, oy + 2 + bob, PAL.hairDark, PAL.hairHi, { longHair: true, eyesOffsetX: -1 });
}

// 4. Seated Young Dev / Student C (18x28, 2 frames) — olive tee & glasses
function drawSeatedDev(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  const bob = frame === 1 ? 1 : 0;
  drawShadow(buf, ox + 9, oy + 26, 6);

  // Red plastic stool
  buf.rect(ox + 4, oy + 19, 10, 3, PAL.stoolRedBase);
  buf.rect(ox + 4, oy + 19, 10, 1, PAL.stoolRedHi);
  buf.rect(ox + 5, oy + 22, 2, 4, PAL.stoolRedShade);
  buf.rect(ox + 11, oy + 22, 2, 4, PAL.stoolRedDark);

  // Jeans & sneakers
  buf.rect(ox + 10, oy + 18, 5, 3, "#314a6b");
  buf.rect(ox + 12, oy + 21, 3, 4, "#314a6b");
  buf.rect(ox + 12, oy + 25, 4, 2, PAL.creamBase);

  // Olive green t-shirt
  buf.rect(ox + 5, oy + 11 + bob, 8, 8, "#6a8052");
  buf.rect(ox + 6, oy + 10 + bob, 6, 1, "#8ea372");
  buf.rect(ox + 5, oy + 11 + bob, 2, 7, "#8ea372");
  buf.rect(ox + 11, oy + 12 + bob, 2, 7, "#4d5e3b");

  // Arm resting forward
  buf.rect(ox + 12, oy + 13 + bob, 3, 3, PAL.skinBase);

  // Head with rectangular glasses
  drawHead(buf, ox + 8, oy + 2 + bob, PAL.hairDark, PAL.hairHi, { glasses: true, eyesOffsetX: 0 });
}

// 5. Standing Customer A (18x32, 2 frames) — waiting for takeaway coffee
function drawStandingCustomer(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  const bob = frame === 1 ? 1 : 0;
  drawShadow(buf, ox + 9, oy + 30, 6);

  // Trousers & shoes
  buf.rect(ox + 6, oy + 21, 3, 8, "#474038");
  buf.rect(ox + 10, oy + 21, 3, 8, "#36302a");
  buf.rect(ox + 5, oy + 29, 4, 2, PAL.outWarm);
  buf.rect(ox + 10, oy + 29, 4, 2, PAL.outWarm);

  // Mustard striped casual shirt with rounded shoulders
  buf.rect(ox + 5, oy + 12 + bob, 9, 9, PAL.ochreBase);
  buf.rect(ox + 6, oy + 11 + bob, 7, 1, PAL.ochreHi);
  buf.rect(ox + 5, oy + 12 + bob, 2, 8, PAL.ochreHi);
  buf.rect(ox + 5, oy + 14 + bob, 9, 2, PAL.creamBase);
  buf.rect(ox + 5, oy + 18 + bob, 9, 1, PAL.creamBase);

  // Arms (right holding iconic Saigon iced-coffee takeaway bag)
  buf.rect(ox + 3, oy + 13 + bob, 2, 6, PAL.skinBase);
  buf.rect(ox + 3, oy + 13 + bob, 2, 2, PAL.ochreHi);
  buf.rect(ox + 14, oy + 13 + bob, 2, 6, PAL.skinBase);
  buf.rect(ox + 14, oy + 13 + bob, 2, 2, PAL.ochreBase);
  buf.rect(ox + 14, oy + 19 + bob, 3, 4, PAL.iceHi);
  buf.rect(ox + 14, oy + 20 + bob, 3, 3, PAL.coffeeMid);
  buf.set(ox + 15, oy + 18 + bob, PAL.stoolRedHi); // straw

  // Head
  drawHead(buf, ox + 9, oy + 3 + bob, PAL.hairDark, PAL.hairHi, { eyesOffsetX: 0 });
}

// 6. Pedestrian A with conical hat (`nón lá`) (18x32, 2 frames)
function drawPedestrianNonLa(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  const bob = frame === 1 ? 1 : 0;
  drawShadow(buf, ox + 9, oy + 30, 6);

  // Dark trousers & subtle stride shift
  buf.rect(ox + 6, oy + 21, 3, 8, "#2a2d36");
  buf.rect(ox + 10 + (frame === 1 ? 1 : 0), oy + 21, 3, 8, "#1e2026");
  buf.rect(ox + 5, oy + 29, 4, 2, PAL.woodDark);
  buf.rect(ox + 10 + (frame === 1 ? 1 : 0), oy + 29, 4, 2, PAL.woodDark);

  // Sage/teal everyday blouse
  buf.rect(ox + 5, oy + 12 + bob, 9, 10, "#5e8f87");
  buf.rect(ox + 6, oy + 11 + bob, 7, 1, "#84b5ad");
  buf.rect(ox + 5, oy + 12 + bob, 2, 9, "#84b5ad");
  buf.rect(ox + 12, oy + 13 + bob, 2, 9, "#3d665f");

  // Arms & woven red-striped market bag
  buf.rect(ox + 3, oy + 13 + bob, 2, 6, PAL.skinBase);
  buf.rect(ox + 14, oy + 13 + bob, 2, 5, PAL.skinBase);
  buf.rect(ox + 1, oy + 18 + bob, 5, 6, PAL.signRedBase);
  buf.rect(ox + 2, oy + 20 + bob, 3, 2, PAL.creamBase);

  // Face peeking beneath conical hat
  buf.rect(ox + 6, oy + 7 + bob, 6, 4, PAL.skinBase);
  buf.rect(ox + 7, oy + 11 + bob, 4, 1, PAL.skinBase);
  buf.set(ox + 7, oy + 9 + bob, PAL.outWarm);
  buf.set(ox + 10, oy + 9 + bob, PAL.outWarm);
  // Pink silk chin strap
  buf.set(ox + 6, oy + 10 + bob, PAL.bougBase);
  buf.set(ox + 11, oy + 10 + bob, PAL.bougBase);

  // Iconic Vietnamese `nón lá` conical palm-leaf hat
  buf.rect(ox + 8, oy + 1 + bob, 2, 1, PAL.nonLaHi);
  buf.rect(ox + 6, oy + 2 + bob, 6, 1, PAL.nonLaHi);
  buf.rect(ox + 4, oy + 3 + bob, 10, 2, PAL.nonLaBase);
  buf.rect(ox + 2, oy + 5 + bob, 14, 2, PAL.nonLaBase);
  buf.rect(ox + 1, oy + 6 + bob, 16, 1, PAL.nonLaShade);
  buf.rect(ox + 3, oy + 4 + bob, 5, 1, PAL.nonLaHi);
  buf.rect(ox + 11, oy + 5 + bob, 4, 1, PAL.nonLaShade);
}

// 7. Casual Neighbor Pedestrian B (18x32, 2 frames)
function drawPedestrianB(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  const bob = frame === 1 ? 1 : 0;
  drawShadow(buf, ox + 9, oy + 30, 6);

  // Shorts & legs
  buf.rect(ox + 6, oy + 20, 3, 4, "#665c4e");
  buf.rect(ox + 10, oy + 20, 3, 4, "#4d453b");
  buf.rect(ox + 6, oy + 24, 2, 5, PAL.skinBase);
  buf.rect(ox + 10 + frame, oy + 24, 2, 5, PAL.skinShade);
  buf.rect(ox + 5, oy + 29, 4, 2, PAL.stoolBlueDark);
  buf.rect(ox + 10 + frame, oy + 29, 4, 2, PAL.stoolBlueDark);

  // Cream collared shirt
  buf.rect(ox + 5, oy + 12 + bob, 9, 9, PAL.creamBase);
  buf.rect(ox + 6, oy + 11 + bob, 7, 1, PAL.creamHi);
  buf.rect(ox + 5, oy + 12 + bob, 2, 8, PAL.creamHi);
  buf.rect(ox + 9, oy + 12 + bob, 1, 8, PAL.creamShade);

  // Arms
  buf.rect(ox + 3, oy + 13 + bob, 2, 6, PAL.skinBase);
  buf.rect(ox + 14, oy + 13 + bob, 2, 6, PAL.skinBase);

  // Head
  drawHead(buf, ox + 9, oy + 3 + bob, PAL.hairDark, PAL.hairHi, { eyesOffsetX: 0 });
}

export function buildCharactersSheet(): PixelBuffer {
  const buf = new PixelBuffer(256, 96);

  // Row 0: Standing / Owner / Pedestrians (each 18x32, 2 horizontal frames)
  drawOwner(buf, 0, 0, 0);
  drawOwner(buf, 18, 0, 1);

  drawStandingCustomer(buf, 40, 0, 0);
  drawStandingCustomer(buf, 58, 0, 1);

  drawPedestrianNonLa(buf, 80, 0, 0);
  drawPedestrianNonLa(buf, 98, 0, 1);

  drawPedestrianB(buf, 120, 0, 0);
  drawPedestrianB(buf, 138, 0, 1);

  // Row 1: Seated customers on plastic stools (each 18x28, 2 horizontal frames)
  drawSeatedUncle(buf, 0, 40, 0);
  drawSeatedUncle(buf, 18, 40, 1);

  drawSeatedWoman(buf, 40, 40, 0);
  drawSeatedWoman(buf, 58, 40, 1);

  drawSeatedDev(buf, 80, 40, 0);
  drawSeatedDev(buf, 98, 40, 1);

  return buf;
}
