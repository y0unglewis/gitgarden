import { PixelBuffer, withAlpha } from "./canvas-buffer";
import { PAL } from "./palette";

/**
 * Phase 1.3 Neighborhood Animals & Ambient Particles Sheet (256 x 128).
 * Animals live independently of contribution counts:
 *  - Cats (18x14, 2f): walk, sit, sleep, stretch
 *  - Dogs (22x16, 2f): walk, sit, lie
 *  - Birds (12x10, 2f): perch, fly
 *  - Falling leaf particle (6x6, 2f)
 */

function drawCatWalk(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  buf.ellipse(ox + 9, oy + 12, 6, 1, withAlpha(PAL.shadowHex, 0.34), true);
  // Tail raised gently
  buf.rect(ox + 2, oy + (frame === 1 ? 3 : 4), 2, 4, PAL.catBase);
  buf.set(ox + 1, oy + (frame === 1 ? 2 : 3), PAL.catHi);
  // Torso with tabby stripes
  buf.rect(ox + 4, oy + 6, 9, 4, PAL.catBase);
  buf.rect(ox + 4, oy + 6, 9, 1, PAL.catHi);
  buf.rect(ox + 6, oy + 7, 1, 2, PAL.catStripe);
  buf.rect(ox + 9, oy + 7, 1, 2, PAL.catStripe);
  // Paws stepping
  buf.rect(ox + 4 + (frame === 1 ? 1 : 0), oy + 10, 2, 3, PAL.catCream);
  buf.rect(ox + 11 - (frame === 1 ? 1 : 0), oy + 10, 2, 3, PAL.catCream);
  // Head & ears
  buf.rect(ox + 12, oy + 3, 5, 4, PAL.catHi);
  buf.set(ox + 12, oy + 2, PAL.catBase);
  buf.set(ox + 16, oy + 2, PAL.catBase);
  buf.set(ox + 15, oy + 5, PAL.outWarm);
}

function drawCatSit(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  buf.ellipse(ox + 9, oy + 12, 5, 1, withAlpha(PAL.shadowHex, 0.34), true);
  // Tail swaying subtly
  buf.rect(ox + 3, oy + 10, 4, 2, PAL.catBase);
  buf.set(ox + (frame === 1 ? 2 : 1), oy + (frame === 1 ? 8 : 9), PAL.catHi);
  // Upright seated body
  buf.rect(ox + 6, oy + 6, 6, 6, PAL.catBase);
  buf.rect(ox + 7, oy + 8, 4, 4, PAL.catCream);
  buf.rect(ox + 7, oy + 7, 2, 1, PAL.catStripe);
  // Head & ears
  buf.rect(ox + 6, oy + 2, 6, 4, PAL.catHi);
  buf.set(ox + 6, oy + 1, PAL.catBase);
  buf.set(ox + 11, oy + 1, PAL.catBase);
  buf.set(ox + 8, oy + 4, PAL.outWarm);
  buf.set(ox + 10, oy + 4, PAL.outWarm);
}

function drawCatSleep(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  const breathe = frame === 1 ? 1 : 0;
  buf.ellipse(ox + 9, oy + 12, 7, 2, withAlpha(PAL.shadowHex, 0.34), true);
  buf.ellipse(ox + 9, oy + 9 - breathe * 0.4, 6, 3, PAL.catBase);
  buf.rect(ox + 5, oy + 7 - breathe, 6, 2, PAL.catHi);
  buf.set(ox + 7, oy + 8, PAL.catStripe);
  buf.set(ox + 10, oy + 8, PAL.catStripe);
  buf.rect(ox + 12, oy + 8, 4, 3, PAL.catHi);
  buf.set(ox + 13, oy + 7, PAL.catBase);
  buf.set(ox + 15, oy + 7, PAL.catBase);
  buf.set(ox + 14, oy + 9, PAL.outWarm);
}

function drawCatStretch(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  buf.ellipse(ox + 9, oy + 12, 7, 1, withAlpha(PAL.shadowHex, 0.34), true);
  // Arched hind quarters + extended front paws
  buf.rect(ox + 3, oy + 4 - (frame === 1 ? 1 : 0), 5, 5, PAL.catBase);
  buf.rect(ox + 3, oy + 9, 2, 4, PAL.catCream);
  buf.rect(ox + 2, oy + 2, 1, 3, PAL.catHi); // raised tail
  buf.rect(ox + 7, oy + 7, 6, 3, PAL.catBase);
  buf.rect(ox + 10, oy + 10, 6, 2, PAL.catCream); // front stretch paws
  buf.rect(ox + 12, oy + 6, 4, 3, PAL.catHi);
  buf.set(ox + 15, oy + 7, PAL.outWarm);
}

function drawDogWalk(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  buf.ellipse(ox + 11, oy + 14, 8, 2, withAlpha(PAL.shadowHex, 0.34), true);
  // Curled golden tail (`chó vàng`)
  buf.rect(ox + 2, oy + (frame === 1 ? 5 : 6), 3, 2, PAL.dogHi);
  buf.rect(ox + 5, oy + 7, 10, 5, PAL.dogBase);
  buf.rect(ox + 5, oy + 7, 10, 1, PAL.dogHi);
  buf.rect(ox + 5, oy + 11, 10, 1, PAL.dogShade);
  // Stepping legs
  buf.rect(ox + 5 + (frame === 1 ? 1 : 0), oy + 12, 2, 3, PAL.dogShade);
  buf.rect(ox + 13 - (frame === 1 ? 1 : 0), oy + 12, 2, 3, PAL.dogShade);
  // Head & floppy ears
  buf.rect(ox + 14, oy + 4, 6, 5, PAL.dogHi);
  buf.rect(ox + 14, oy + 4, 2, 4, PAL.dogShade);
  buf.rect(ox + 19, oy + 6, 2, 2, PAL.dogDark); // nose/snout
  buf.set(ox + 17, oy + 5, PAL.outWarm);
}

function drawDogSit(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  buf.ellipse(ox + 11, oy + 14, 6, 2, withAlpha(PAL.shadowHex, 0.34), true);
  // Wagging tail
  buf.rect(ox + (frame === 1 ? 3 : 4), oy + 10, 3, 2, PAL.dogHi);
  buf.rect(ox + 7, oy + 7, 7, 7, PAL.dogBase);
  buf.rect(ox + 9, oy + 9, 4, 5, PAL.dogHi);
  buf.rect(ox + 8, oy + 2, 7, 5, PAL.dogHi);
  buf.rect(ox + 7, oy + 3, 2, 4, PAL.dogShade);
  buf.set(ox + 11, oy + 4, PAL.outWarm);
  buf.set(ox + 14, oy + 4, PAL.outWarm);
  buf.rect(ox + 13, oy + 5, 2, 1, PAL.dogDark);
}

function drawDogLie(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  const breathe = frame === 1 ? 1 : 0;
  buf.ellipse(ox + 11, oy + 14, 9, 2, withAlpha(PAL.shadowHex, 0.34), true);
  buf.ellipse(ox + 10, oy + 11, 8, 3, PAL.dogBase);
  buf.rect(ox + 4, oy + 9 - breathe, 10, 2, PAL.dogHi);
  buf.rect(ox + 15, oy + 9, 5, 4, PAL.dogHi);
  buf.rect(ox + 14, oy + 9, 2, 3, PAL.dogShade);
  buf.rect(ox + 18, oy + 11, 3, 2, PAL.dogDark);
  buf.set(ox + 17, oy + 10, PAL.outWarm);
}

function drawBirdPerch(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  const headShift = frame === 1 ? 1 : 0;
  buf.ellipse(ox + 6, oy + 6, 3, 2, PAL.birdBrown);
  buf.rect(ox + 4, oy + 7, 4, 1, PAL.birdBelly);
  buf.rect(ox + 3 + headShift, oy + 3, 3, 3, PAL.birdBrownHi);
  buf.set(ox + 2 + headShift, oy + 4, PAL.ochreHi); // beak
  buf.set(ox + 4 + headShift, oy + 4, PAL.outWarm);
  buf.rect(ox + 9, oy + 5, 2, 1, PAL.birdBrownDark); // tail
  buf.set(ox + 5, oy + 8, PAL.woodDark);
  buf.set(ox + 7, oy + 8, PAL.woodDark);
}

function drawBirdFly(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  buf.rect(ox + 4, oy + 5, 5, 2, PAL.birdBrown);
  buf.set(ox + 3, oy + 5, PAL.ochreHi);
  buf.set(ox + 9, oy + 5, PAL.birdBrownDark);
  if (frame === 0) {
    // Wings swept up
    buf.rect(ox + 4, oy + 2, 4, 3, PAL.birdBrownHi);
    buf.rect(ox + 3, oy + 1, 3, 2, PAL.birdBrownDark);
  } else {
    // Wings swept down
    buf.rect(ox + 4, oy + 6, 4, 3, PAL.birdBrownHi);
    buf.rect(ox + 5, oy + 8, 3, 1, PAL.birdBrownDark);
  }
}

function drawFallingLeaf(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  if (frame === 0) {
    buf.rect(ox + 2, oy + 2, 3, 2, PAL.leafFallA);
    buf.set(ox + 1, oy + 3, PAL.leafFallShade);
    buf.set(ox + 4, oy + 1, PAL.leafFallB);
  } else {
    buf.rect(ox + 2, oy + 1, 2, 3, PAL.leafFallB);
    buf.set(ox + 3, oy + 4, PAL.leafFallShade);
    buf.set(ox + 1, oy + 2, PAL.leafFallA);
  }
}

export function buildAnimalsSheet(): PixelBuffer {
  const buf = new PixelBuffer(256, 128);

  // Cats (row y=0, 18x14, 2f each)
  for (let f = 0; f < 2; f++) {
    drawCatWalk(buf, 0 + f * 18, 0, f);
    drawCatSit(buf, 44 + f * 18, 0, f);
    drawCatSleep(buf, 88 + f * 18, 0, f);
    drawCatStretch(buf, 132 + f * 18, 0, f);
  }

  // Dogs (row y=28, 22x16, 2f each)
  for (let f = 0; f < 2; f++) {
    drawDogWalk(buf, 0 + f * 22, 28, f);
    drawDogSit(buf, 52 + f * 22, 28, f);
    drawDogLie(buf, 104 + f * 22, 28, f);
  }

  // Birds & falling leaf (row y=60)
  for (let f = 0; f < 2; f++) {
    drawBirdPerch(buf, 0 + f * 12, 60, f);
    drawBirdFly(buf, 32 + f * 12, 60, f);
    drawFallingLeaf(buf, 64 + f * 6, 60, f);
  }

  return buf;
}
