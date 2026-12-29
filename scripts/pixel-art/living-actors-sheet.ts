import { PixelBuffer, withAlpha } from "./canvas-buffer";
import { PAL } from "./palette";

/**
 * Phase 1.3 Living Actors & Road Traffic Sheet (512 x 320).
 * Consistent 18x32 standing / 18x28 seated / 20x28 crouched pixel scale
 * matching `characters-sheet.png`, plus directional road traffic with riders.
 */

interface PersonStyle {
  shirtHi: string;
  shirtBase: string;
  shirtShade: string;
  pants: string;
  shoes: string;
  hair: string;
  skinHi?: string;
  skin?: string;
  backpack?: string;
  lanyard?: boolean;
  notebook?: boolean;
  bag?: string;
  apron?: string;
  cap?: string;
  longHair?: boolean;
}

function drawWalkingPerson(
  buf: PixelBuffer,
  ox: number,
  oy: number,
  frame: number,
  style: PersonStyle,
): void {
  const skinHi = style.skinHi ?? PAL.skinHi;
  const skin = style.skin ?? PAL.skinBase;
  const stride = frame === 1 ? 2 : frame === 3 ? -2 : 0;
  const bob = frame === 1 || frame === 3 ? 1 : 0;
  const armSwing = frame === 1 ? -1 : frame === 3 ? 1 : 0;

  // Ground contact shadow
  buf.ellipse(ox + 9, oy + 30, 6, 2, withAlpha(PAL.shadowHex, 0.38), true);

  // Backpack tucked behind upper torso when present
  if (style.backpack) {
    buf.rect(ox + 3, oy + 12 + bob, 3, 8, style.backpack);
    buf.rect(ox + 3, oy + 12 + bob, 2, 2, PAL.outCool);
  }

  // Legs with crisp 4-frame stride cycle
  buf.rect(ox + 6 + Math.min(0, stride), oy + 21, 3, 8, style.pants);
  buf.rect(ox + 9 + Math.max(0, stride), oy + 21, 3, 8, style.pants);
  buf.rect(ox + 5 + Math.min(0, stride), oy + 28, 4, 2, style.shoes);
  buf.rect(ox + 9 + Math.max(0, stride), oy + 28, 4, 2, style.shoes);

  // Torso
  buf.rect(ox + 5, oy + 11 + bob, 8, 10, style.shirtBase);
  buf.rect(ox + 5, oy + 11 + bob, 2, 9, style.shirtHi);
  buf.rect(ox + 11, oy + 11 + bob, 2, 9, style.shirtShade);

  // Optional apron / lanyard / collar accents
  if (style.apron) {
    buf.rect(ox + 6, oy + 14 + bob, 6, 8, style.apron);
  }
  if (style.lanyard) {
    buf.rect(ox + 8, oy + 11 + bob, 1, 5, PAL.lanyardBlue);
    buf.rect(ox + 10, oy + 11 + bob, 1, 5, PAL.lanyardBlue);
    buf.rect(ox + 8, oy + 16 + bob, 3, 2, PAL.uteWhiteHi); // student ID card
  }

  // Arms
  buf.rect(ox + 3, oy + 12 + bob + armSwing, 2, 6, skin);
  buf.rect(ox + 13, oy + 12 + bob - armSwing, 2, 6, skin);

  // Optional notebook or grocery shopping bag
  if (style.notebook) {
    buf.rect(ox + 12, oy + 16 + bob, 3, 4, PAL.paperWarm);
    buf.rect(ox + 12, oy + 16 + bob, 1, 4, PAL.uteNavy);
  }
  if (style.bag) {
    buf.rect(ox + 13, oy + 18 + bob - armSwing, 4, 5, style.bag);
    buf.set(ox + 14, oy + 17 + bob - armSwing, PAL.creamHi);
    buf.set(ox + 15, oy + 17 + bob - armSwing, PAL.creamHi);
  }

  // Head & hair
  buf.rect(ox + 6, oy + 3 + bob, 6, 2, style.hair);
  if (style.longHair) {
    buf.rect(ox + 5, oy + 5 + bob, 2, 7, style.hair);
  }
  buf.rect(ox + 6, oy + 5 + bob, 6, 5, skin);
  buf.rect(ox + 6, oy + 5 + bob, 2, 4, skinHi);
  buf.set(ox + 8, oy + 7 + bob, PAL.outWarm);
  buf.set(ox + 11, oy + 7 + bob, PAL.outWarm);
  if (style.cap) {
    buf.rect(ox + 6, oy + 2 + bob, 7, 2, style.cap);
    buf.rect(ox + 11, oy + 3 + bob, 3, 1, style.cap);
  }
}

function drawIdleActionPerson(
  buf: PixelBuffer,
  ox: number,
  oy: number,
  frame: number,
  style: PersonStyle,
  prop: "none" | "pour_coffee" | "banhmi_prep" | "hold_book" | "serve",
): void {
  const bob = frame === 1 ? 1 : 0;
  const skinHi = style.skinHi ?? PAL.skinHi;
  const skin = style.skin ?? PAL.skinBase;

  buf.ellipse(ox + 9, oy + 30, 6, 2, withAlpha(PAL.shadowHex, 0.38), true);
  buf.rect(ox + 6, oy + 21, 3, 8, style.pants);
  buf.rect(ox + 10, oy + 21, 3, 8, style.pants);
  buf.rect(ox + 5, oy + 28, 4, 2, style.shoes);
  buf.rect(ox + 10, oy + 28, 4, 2, style.shoes);

  buf.rect(ox + 5, oy + 11 + bob, 9, 10, style.shirtBase);
  buf.rect(ox + 5, oy + 11 + bob, 2, 9, style.shirtHi);
  buf.rect(ox + 12, oy + 11 + bob, 2, 9, style.shirtShade);

  if (style.apron) {
    buf.rect(ox + 6, oy + 14 + bob, 7, 8, style.apron);
    buf.rect(ox + 7, oy + 12 + bob, 1, 2, style.apron);
    buf.rect(ox + 11, oy + 12 + bob, 1, 2, style.apron);
  }
  if (style.lanyard) {
    buf.rect(ox + 8, oy + 11 + bob, 1, 5, PAL.lanyardBlue);
    buf.rect(ox + 10, oy + 11 + bob, 1, 5, PAL.lanyardBlue);
    buf.rect(ox + 8, oy + 16 + bob, 3, 2, PAL.uteWhiteHi);
  }

  // Arms based on storefront activity
  buf.rect(ox + 3, oy + 12 + bob, 2, 6, skin);
  if (prop === "pour_coffee") {
    buf.rect(ox + 14, oy + (frame === 1 ? 10 : 12) + bob, 2, 5, skin);
    buf.rect(ox + 15, oy + (frame === 1 ? 11 : 13), 2, 4, PAL.steelBase); // phin/kettle
  } else if (prop === "banhmi_prep") {
    buf.rect(ox + 13, oy + 14 + bob, 3, 2, skin);
    buf.rect(ox + 12, oy + 15 + (frame === 1 ? 1 : 0), 5, 2, PAL.breadHi); // bánh mì loaf
  } else if (prop === "hold_book") {
    buf.rect(ox + 13, oy + 14 + bob, 2, 4, skin);
    buf.rect(ox + 12, oy + 13 + bob, 5, 5, PAL.norenHi);
    buf.rect(ox + 13, oy + 14 + bob, 3, 3, PAL.paperWarm);
  } else if (prop === "serve") {
    buf.rect(ox + 14, oy + (frame === 1 ? 11 : 13), 2, 5, skin);
  } else {
    buf.rect(ox + 14, oy + 12 + bob, 2, 6, skin);
  }

  buf.rect(ox + 6, oy + 3 + bob, 6, 2, style.hair);
  if (style.longHair) {
    buf.rect(ox + 5, oy + 5 + bob, 2, 7, style.hair);
  }
  buf.rect(ox + 6, oy + 5 + bob, 6, 5, skin);
  buf.rect(ox + 6, oy + 5 + bob, 2, 4, skinHi);
  buf.set(ox + 8, oy + 7 + bob, PAL.outWarm);
  buf.set(ox + 11, oy + 7 + bob, PAL.outWarm);
  if (style.cap) {
    buf.rect(ox + 6, oy + 2 + bob, 7, 2, style.cap);
  }
}

function drawSeatedPerson(
  buf: PixelBuffer,
  ox: number,
  oy: number,
  frame: number,
  style: PersonStyle,
  mode: "drink" | "read",
): void {
  const bob = frame === 1 ? 1 : 0;
  buf.ellipse(ox + 9, oy + 26, 6, 2, withAlpha(PAL.shadowHex, 0.36), true);

  // Bent legs
  buf.rect(ox + 6, oy + 19, 6, 3, style.pants);
  buf.rect(ox + 10, oy + 21, 3, 5, style.pants);
  buf.rect(ox + 10, oy + 25, 4, 2, style.shoes);

  // Torso
  buf.rect(ox + 5, oy + 11 + bob, 8, 9, style.shirtBase);
  buf.rect(ox + 5, oy + 11 + bob, 2, 8, style.shirtHi);

  // Head
  buf.rect(ox + 6, oy + 3 + bob, 6, 2, style.hair);
  if (style.longHair) buf.rect(ox + 5, oy + 5 + bob, 2, 6, style.hair);
  buf.rect(ox + 6, oy + 5 + bob, 6, 5, PAL.skinBase);
  buf.rect(ox + 6, oy + 5 + bob, 2, 4, PAL.skinHi);
  buf.set(ox + 8, oy + 7 + bob, PAL.outWarm);
  buf.set(ox + 11, oy + 7 + bob, PAL.outWarm);

  if (mode === "drink") {
    const cupY = frame === 1 ? oy + 9 : oy + 13;
    buf.rect(ox + 12, cupY + 1, 2, 2, PAL.skinBase);
    buf.rect(ox + 13, cupY - 1, 3, 4, PAL.coffeeMid);
    buf.rect(ox + 13, cupY + 2, 3, 1, PAL.milkCream);
    buf.set(ox + 14, cupY - 2, PAL.stoolRedHi);
  } else {
    // Reading open book on bench!
    buf.rect(ox + 11, oy + 13 + bob, 5, 4, PAL.paperWarm);
    buf.rect(ox + 11, oy + 13 + bob, 1, 4, PAL.norenBase);
    buf.rect(ox + 15, oy + 13 + bob, 1, 4, PAL.norenBase);
    buf.set(ox + 13, oy + 14 + bob, PAL.concShade);
  }
}

function drawMechanicCrouch(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  const reach = frame === 1 ? 1 : 0;
  buf.ellipse(ox + 10, oy + 26, 7, 2, withAlpha(PAL.shadowHex, 0.38), true);
  // Crouched trousers
  buf.rect(ox + 4, oy + 18, 8, 6, "#2c3440");
  buf.rect(ox + 6, oy + 23, 5, 3, "#1f252e");
  // Blue mechanic jumpsuit / shirt
  buf.rect(ox + 5, oy + 11, 8, 8, PAL.shutterBase);
  buf.rect(ox + 5, oy + 11, 2, 7, PAL.shutterHi);
  // Head & dark hair
  buf.rect(ox + 8, oy + 4, 6, 2, PAL.hairDark);
  buf.rect(ox + 8, oy + 6, 6, 5, PAL.skinBase);
  buf.set(ox + 12, oy + 8, PAL.outWarm);
  // Reaching arm with silver wrench
  buf.rect(ox + 12, oy + 15 - reach, 4, 2, PAL.skinBase);
  buf.rect(ox + 15, oy + 14 - reach, 4, 2, PAL.steelHi);
  buf.set(ox + 18, oy + 13 - reach, PAL.steelBase);
}

function drawMotorbikeRider(
  buf: PixelBuffer,
  ox: number,
  oy: number,
  frame: number,
  bodyHi: string,
  bodyBase: string,
  bodyShade: string,
  helmetCol: string,
  jacketCol: string,
  deliveryBox: boolean,
): void {
  buf.ellipse(ox + 21, oy + 29, 16, 3, withAlpha(PAL.shadowHex, 0.36), true);

  // Wheels with subtle spoke spin between frame 0 and 1
  for (const wx of [ox + 9, ox + 33]) {
    buf.ellipse(wx, oy + 24, 5, 5, PAL.tireDark);
    buf.ellipse(wx, oy + 24, 3, 3, PAL.tireBase);
    if (frame === 0) {
      buf.rect(wx - 2, oy + 24, 5, 1, PAL.steelBase);
      buf.rect(wx, oy + 22, 1, 5, PAL.steelBase);
    } else {
      buf.set(wx - 1, oy + 23, PAL.steelBase);
      buf.set(wx + 1, oy + 25, PAL.steelBase);
      buf.set(wx + 1, oy + 23, PAL.steelBase);
      buf.set(wx - 1, oy + 25, PAL.steelBase);
    }
  }

  // Chassis & exhaust
  buf.rect(ox + 10, oy + 22, 22, 3, PAL.steelShade);
  buf.rect(ox + 11, oy + 16, 16, 6, bodyBase);
  buf.rect(ox + 12, oy + 15, 14, 2, bodyHi);
  buf.rect(ox + 11, oy + 20, 16, 2, bodyShade);
  // Front fairing & headlight
  buf.rect(ox + 26, oy + 12, 6, 10, bodyBase);
  buf.rect(ox + 31, oy + 13, 2, 3, PAL.warmCore);
  // Seat & handlebars
  buf.rect(ox + 11, oy + 14, 12, 3, PAL.tireDark);
  buf.rect(ox + 26, oy + 9, 4, 2, PAL.ironDark);

  // Optional rear delivery cargo box
  if (deliveryBox) {
    buf.rect(ox + 2, oy + 9, 10, 9, PAL.deliveryGreen);
    buf.rect(ox + 2, oy + 9, 10, 2, PAL.deliveryGreenHi);
    buf.rect(ox + 2, oy + 16, 10, 2, PAL.deliveryGreenDark);
    buf.rect(ox + 4, oy + 12, 6, 2, PAL.deliveryAmber);
  }

  // Rider sitting upright with helmet
  const bob = frame === 1 ? 1 : 0;
  buf.rect(ox + 17, oy + 14, 5, 6, "#2c3645"); // leg
  buf.rect(ox + 15, oy + 6 + bob, 7, 9, jacketCol);
  buf.rect(ox + 21, oy + 8 + bob, 6, 2, jacketCol); // arm on handlebar
  buf.ellipse(ox + 19, oy + 4 + bob, 4, 3, helmetCol);
  buf.rect(ox + 21, oy + 3 + bob, 2, 2, PAL.outCool); // visor
}

function drawCyclist(buf: PixelBuffer, ox: number, oy: number, frame: number): void {
  buf.ellipse(ox + 19, oy + 29, 14, 2, withAlpha(PAL.shadowHex, 0.34), true);

  for (const wx of [ox + 8, ox + 29]) {
    buf.ellipse(wx, oy + 23, 6, 6, PAL.tireDark);
    buf.ellipse(wx, oy + 23, 4, 4, "#8a9aa8");
    if (frame === 0) {
      buf.rect(wx - 3, oy + 23, 7, 1, PAL.steelHi);
    } else {
      buf.rect(wx, oy + 20, 1, 7, PAL.steelHi);
    }
  }
  // Bike frame
  buf.line(ox + 8, oy + 23, ox + 17, oy + 23, PAL.stoolBlueBase);
  buf.line(ox + 17, oy + 23, ox + 24, oy + 14, PAL.stoolBlueBase);
  buf.line(ox + 17, oy + 23, ox + 15, oy + 13, PAL.stoolBlueBase);
  buf.line(ox + 15, oy + 13, ox + 24, oy + 14, PAL.stoolBlueHi);
  buf.line(ox + 24, oy + 14, ox + 29, oy + 23, PAL.stoolBlueBase);
  // Handlebars & saddle
  buf.rect(ox + 22, oy + 10, 4, 2, PAL.ironDark);
  buf.rect(ox + 13, oy + 12, 5, 2, PAL.woodDark);

  // Cyclist rider with straw/sun hat vibe
  const pedal = frame === 1 ? 2 : -1;
  buf.rect(ox + 15, oy + 15, 3, 7 + pedal, "#3b4754");
  buf.rect(ox + 15, oy + 6, 6, 9, PAL.creamHi);
  buf.rect(ox + 20, oy + 8, 5, 2, PAL.creamBase);
  buf.ellipse(ox + 18, oy + 4, 3, 3, PAL.skinBase);
  buf.rect(ox + 14, oy + 1, 9, 2, PAL.nonLaBase);
}

export function buildLivingActorsSheet(): PixelBuffer {
  const buf = new PixelBuffer(512, 320);

  // Row 0 (y=0): 4-frame walking cycles (18x32, strideX=18)
  const studentA: PersonStyle = {
    shirtHi: PAL.uteWhiteHi,
    shirtBase: PAL.uteWhiteBase,
    shirtShade: PAL.uteNavyHi,
    pants: "#263345",
    shoes: PAL.uteWhiteBase,
    hair: PAL.hairDark,
    backpack: PAL.uteNavy,
    lanyard: true,
    notebook: true,
  };
  const studentB: PersonStyle = {
    shirtHi: PAL.uteNavyHi,
    shirtBase: PAL.uteNavy,
    shirtShade: "#142a4f",
    pants: "#3a4554",
    shoes: PAL.uteWhiteBase,
    hair: PAL.hairDark,
    backpack: PAL.shutterDeep,
    lanyard: true,
    longHair: true,
  };
  const pedA: PersonStyle = {
    shirtHi: PAL.ochreHi,
    shirtBase: PAL.ochreBase,
    shirtShade: PAL.ochreShade,
    pants: "#3f4652",
    shoes: PAL.woodDark,
    hair: PAL.hairDark,
  };
  const pedB: PersonStyle = {
    shirtHi: PAL.mintHi,
    shirtBase: PAL.mintBase,
    shirtShade: PAL.mintShade,
    pants: "#2e3540",
    shoes: PAL.creamBase,
    hair: PAL.hairDark,
    longHair: true,
  };
  const shopper: PersonStyle = {
    shirtHi: PAL.peachHi,
    shirtBase: PAL.peachBase,
    shirtShade: PAL.peachShade,
    pants: "#36404d",
    shoes: PAL.woodMid,
    hair: PAL.hairDark,
    bag: PAL.signRedHi,
  };
  const coffeeCust: PersonStyle = {
    shirtHi: "#cf7d5c",
    shirtBase: PAL.brickBase,
    shirtShade: PAL.brickDark,
    pants: "#2c3442",
    shoes: PAL.tireBase,
    hair: PAL.hairDark,
  };

  for (let f = 0; f < 4; f++) {
    drawWalkingPerson(buf, 0 + f * 18, 0, f, studentA);
    drawWalkingPerson(buf, 80 + f * 18, 0, f, studentB);
    drawWalkingPerson(buf, 160 + f * 18, 0, f, pedA);
    drawWalkingPerson(buf, 240 + f * 18, 0, f, pedB);
    drawWalkingPerson(buf, 320 + f * 18, 0, f, shopper);
    drawWalkingPerson(buf, 400 + f * 18, 0, f, coffeeCust);
  }

  // Row 1 (y=40): 2-frame idle & storefront work sprites (18x32, strideX=18)
  const barista: PersonStyle = {
    shirtHi: PAL.creamHi,
    shirtBase: PAL.creamBase,
    shirtShade: PAL.creamMid,
    pants: "#2d333d",
    shoes: PAL.woodDark,
    hair: PAL.hairDark,
    apron: PAL.apronBrown,
  };
  const banhmiVendor: PersonStyle = {
    shirtHi: PAL.peachHi,
    shirtBase: PAL.peachBase,
    shirtShade: PAL.peachShade,
    pants: "#363b45",
    shoes: PAL.woodDark,
    hair: PAL.hairDark,
    apron: PAL.apronCream,
    cap: PAL.nonLaBase,
  };
  const groceryOwner: PersonStyle = {
    shirtHi: PAL.blueHi,
    shirtBase: PAL.blueBase,
    shirtShade: PAL.blueShade,
    pants: "#2f3842",
    shoes: PAL.woodDark,
    hair: PAL.hairGrey,
    apron: PAL.apronTeal,
  };
  const bookstoreOwner: PersonStyle = {
    shirtHi: PAL.creamHi,
    shirtBase: PAL.paperWarm,
    shirtShade: PAL.creamMid,
    pants: "#3c3530",
    shoes: PAL.cedarDark,
    hair: PAL.hairDark,
    apron: PAL.norenBase,
    longHair: true,
  };

  for (let f = 0; f < 2; f++) {
    drawIdleActionPerson(buf, 0 + f * 18, 40, f, studentA, "none");
    drawIdleActionPerson(buf, 44 + f * 18, 40, f, studentB, "none");
    drawIdleActionPerson(buf, 88 + f * 18, 40, f, barista, "pour_coffee");
    drawIdleActionPerson(buf, 132 + f * 18, 40, f, banhmiVendor, "banhmi_prep");
    drawIdleActionPerson(buf, 176 + f * 18, 40, f, groceryOwner, "serve");
    drawIdleActionPerson(buf, 220 + f * 18, 40, f, bookstoreOwner, "hold_book");
  }

  // Row 2 (y=80): Seated drinking, reading on Komorebi bench, crouched mechanic
  for (let f = 0; f < 2; f++) {
    drawSeatedPerson(buf, 0 + f * 18, 80, f, coffeeCust, "drink");
    drawSeatedPerson(buf, 44 + f * 18, 80, f, pedB, "read");
    drawMechanicCrouch(buf, 88 + f * 20, 80, f);
  }

  // Row 3 (y=120): Road traffic vehicles with riders (2 frames facing right)
  for (let f = 0; f < 2; f++) {
    drawMotorbikeRider(
      buf,
      0 + f * 42,
      120,
      f,
      PAL.motoMaroonHi,
      PAL.motoMaroon,
      PAL.motoMaroonShade,
      PAL.helmetWhite,
      PAL.blueMid,
      false,
    );
    drawMotorbikeRider(
      buf,
      96 + f * 42,
      120,
      f,
      PAL.scooterMintHi,
      PAL.scooterMint,
      PAL.scooterMintShade,
      PAL.helmetBlue,
      PAL.creamBase,
      false,
    );
    drawMotorbikeRider(
      buf,
      192 + f * 44,
      120,
      f,
      PAL.motoNavyHi,
      PAL.motoNavy,
      PAL.motoNavyShade,
      PAL.deliveryGreenHi,
      PAL.deliveryGreen,
      true,
    );
    drawCyclist(buf, 296 + f * 38, 120, f);
  }

  return buf;
}
