import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import { DEMO_FIXTURE_MAP, type DemoFixtureId } from "@/domain/activity/fixtures";
import { parsePreviewParams } from "@/domain/preview-params";
import { createRng } from "@/engine/prng";
import {
  getHdSpriteMeta,
  HD_ASSET_SHEETS,
  HD_SIDEWALK_MAX_Y,
  HD_SPRITE_REGISTRY,
  HD_WORLD_HEIGHT,
  HD_WORLD_WIDTH,
  validateHdAssetRegistry,
  type HdSpriteId,
} from "@/hd/hd-registry";
import {
  buildHdCafeScene,
  HD_LANDMARK_PRESETS,
  HD_ROAD_LANES,
  HD_VEHICLE_SPRITE_IDS,
  HD_WALKER_LANE_Y,
  sortHdEntities,
  validateHdBusBayClearance,
  validateHdTrafficClearance,
} from "@/hd/hd-scene";
import {
  assignDeterministicWardrobes,
  createInitialHdSimulation,
  HD_LOCAL_WARDROBE_POOL,
  HD_SIMULATION_CAPS,
  HD_STUDENT_WARDROBE_POOL,
  projectHdSimulationEntities,
  stepHdSimulation,
} from "@/hd/hd-simulation";

interface RgbaImage {
  width: number;
  height: number;
  data: Uint8Array;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodeRgbaPng(filePath: string): RgbaImage {
  const buf = fs.readFileSync(filePath);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf[24];
  const colorType = buf[25];
  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 3)) {
    throw new Error(`Expected 8-bit RGBA or indexed PNG, got bitDepth=${bitDepth} colorType=${colorType}`);
  }
  const idatChunks: Buffer[] = [];
  let plte: Buffer | null = null;
  let trns: Buffer | null = null;
  let offset = 8;
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    if (type === "PLTE") {
      plte = buf.subarray(offset + 8, offset + 8 + length);
    } else if (type === "tRNS") {
      trns = buf.subarray(offset + 8, offset + 8 + length);
    } else if (type === "IDAT") {
      idatChunks.push(buf.subarray(offset + 8, offset + 8 + length));
    }
    if (type === "IEND") break;
    offset += 12 + length;
  }
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bpp = colorType === 6 ? 4 : 1;
  const stride = width * bpp;
  const decoded = new Uint8Array(width * height * bpp);

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]!;
    const rowStart = y * (stride + 1) + 1;
    const dstStart = y * stride;
    for (let i = 0; i < stride; i++) {
      const x = raw[rowStart + i]!;
      const a = i >= bpp ? decoded[dstStart + i - bpp]! : 0;
      const b = y > 0 ? decoded[dstStart - stride + i]! : 0;
      const c = y > 0 && i >= bpp ? decoded[dstStart - stride + i - bpp]! : 0;
      let val = x;
      if (filter === 1) val = (x + a) & 0xff;
      else if (filter === 2) val = (x + b) & 0xff;
      else if (filter === 3) val = (x + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (x + paethPredictor(a, b, c)) & 0xff;
      decoded[dstStart + i] = val;
    }
  }

  if (colorType === 6) {
    return { width, height, data: decoded };
  }
  if (!plte) {
    throw new Error(`Indexed PNG missing PLTE chunk: ${filePath}`);
  }
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const idx = decoded[i]!;
    const pOff = idx * 3;
    const dOff = i * 4;
    data[dOff] = plte[pOff] ?? 0;
    data[dOff + 1] = plte[pOff + 1] ?? 0;
    data[dOff + 2] = plte[pOff + 2] ?? 0;
    data[dOff + 3] = trns && idx < trns.length ? trns[idx]! : 255;
  }
  return { width, height, data };
}

function extractFrameRgba(img: RgbaImage, spriteId: HdSpriteId, frameIdx: number): Uint8Array {
  const meta = getHdSpriteMeta(spriteId);
  const sx = meta.x + frameIdx * (meta.animation?.frameStrideX ?? 0);
  const sy = meta.y + frameIdx * (meta.animation?.frameStrideY ?? 0);
  const out = new Uint8Array(meta.w * meta.h * 4);
  for (let y = 0; y < meta.h; y++) {
    const srcOff = ((sy + y) * img.width + sx) * 4;
    const dstOff = y * meta.w * 4;
    out.set(img.data.subarray(srcOff, srcOff + meta.w * 4), dstOff);
  }
  return out;
}

function countDiffPixels(a: Uint8Array, b: Uint8Array): number {
  let diff = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) {
      diff++;
    }
  }
  return diff;
}

function isPureTranslation(
  a: Uint8Array,
  b: Uint8Array,
  w: number,
  h: number,
  dx: number,
  dy: number,
): boolean {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = x - dx;
      const sy = y - dy;
      const dstOff = (y * w + x) * 4;
      const srcVal =
        sx >= 0 && sx < w && sy >= 0 && sy < h
          ? a.subarray((sy * w + sx) * 4, (sy * w + sx) * 4 + 4)
          : [0, 0, 0, 0];
      if (
        b[dstOff] !== srcVal[0] ||
        b[dstOff + 1] !== srcVal[1] ||
        b[dstOff + 2] !== srcVal[2] ||
        b[dstOff + 3] !== srcVal[3]
      ) {
        return false;
      }
    }
  }
  return true;
}

describe("Phase 2.1B HD Vietnamese Neighborhood Prototype", () => {
  it("validates all 8 HD sheets, anchors, and frame bounding boxes", () => {
    expect(Object.keys(HD_ASSET_SHEETS).length).toBe(8);
    const result = validateHdAssetRegistry();
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect("hd_cafe_counter" in HD_SPRITE_REGISTRY).toBe(false);
    expect("hd_cafe_counter_front" in HD_SPRITE_REGISTRY).toBe(true);
    expect("hd_owner_pour" in HD_SPRITE_REGISTRY).toBe(true);
    expect("hd_bus_girl_phone" in HD_SPRITE_REGISTRY).toBe(true);
    expect("hd_city_bus_closed" in HD_SPRITE_REGISTRY).toBe(true);
    expect("hd_fg_railing" in HD_SPRITE_REGISTRY).toBe(true);
    expect("hd_parked_scooter_mint" in HD_SPRITE_REGISTRY).toBe(true);
    expect("hd_wire_bird" in HD_SPRITE_REGISTRY).toBe(true);
    expect("hd_headlight_cone" in HD_SPRITE_REGISTRY).toBe(true);
    expect(getHdSpriteMeta("hd_bldg_bus_shelter").w).toBe(238);
    expect(getHdSpriteMeta("hd_city_bus_closed").w).toBe(204);
    expect(getHdSpriteMeta("hd_city_bus_open").w).toBe(204);
  });

  it("defaults to hd and parses ?art=legacy and all 8 HD landmark focus presets safely", () => {
    expect(parsePreviewParams("").artMode).toBe("hd");
    expect(parsePreviewParams("?art=hd").artMode).toBe("hd");
    expect(parsePreviewParams("?art=legacy").artMode).toBe("legacy");
    expect(parsePreviewParams("?art=3d").artMode).toBe("hd");
    expect(parsePreviewParams("?art=__proto__").artMode).toBe("hd");

    for (const key of Object.keys(HD_LANDMARK_PRESETS)) {
      expect(parsePreviewParams(`?art=hd&focus=${key}`).hdFocusPreset).toBe(key);
    }
    expect(parsePreviewParams("?art=hd&focus=__proto__").hdFocusPreset).toBeNull();
    expect(parsePreviewParams("?art=hd&focus=constructor").hdFocusPreset).toBeNull();
  });

  it("places all 9 unique HD landmarks across 2688x810 with zero repeated placeholder townhouses", () => {
    const highDay = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], {
      lightingMode: "day",
      calendarDate: "2026-05-10",
    });
    const highDusk = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], {
      lightingMode: "dusk",
      calendarDate: "2026-05-10",
    });
    expect(highDay.width).toBe(HD_WORLD_WIDTH);
    expect(HD_WORLD_WIDTH).toBe(2688);
    expect(highDay.height).toBe(HD_WORLD_HEIGHT);

    const expectedLandmarks: HdSpriteId[] = [
      "hd_bldg_komorebi",
      "hd_bldg_grocery",
      "hd_bldg_residence17",
      "hd_cafe_facade_open",
      "hd_banhmi_cart_open",
      "hd_bldg_repair",
      "hd_bldg_hem18",
      "hd_bldg_hcmute",
      "hd_bldg_bus_shelter",
    ];
    for (const spriteId of expectedLandmarks) {
      expect(highDay.entities.some((e) => e.spriteId === spriteId), `missing ${spriteId}`).toBe(true);
    }
    expect(highDay.entities.some((e) => e.spriteId === "hd_flank_left")).toBe(false);
    expect(highDay.entities.some((e) => e.spriteId === "hd_flank_right")).toBe(false);

    // Interactive noticeboard exposed in HD mode
    expect(highDay.interactiveSpots.some((s) => s.id === "noticeboard")).toBe(true);

    // Exact same geometry across lighting modes
    expect(highDusk.seed).toBe(highDay.seed);
    expect(highDusk.entities).toEqual(highDay.entities);
    expect(highDusk.seats).toEqual(highDay.seats);
  });

  it("enforces single café counter ownership with female owner occluded behind counter", () => {
    const scene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], { lightingMode: "dusk" });
    const counters = scene.entities.filter((e) => e.spriteId === "hd_cafe_counter_front");
    expect(counters.length).toBe(1);

    const sim = createInitialHdSimulation(scene, { localDate: "2026-05-10", localHour: 12 });
    const dynamic = projectHdSimulationEntities(sim);
    const owner = dynamic.find((e) => e.id === "resident_cafe_owner");
    expect(owner).toBeDefined();
    expect(owner!.spriteId.startsWith("hd_owner_")).toBe(true);

    const sorted = sortHdEntities([counters[0]!, owner!]);
    expect(sorted[0]!.id).toBe(owner!.id);
  });

  it("prevents duplicate stools under seated customers across all 6 fixtures", () => {
    for (const id of Object.keys(DEMO_FIXTURE_MAP) as DemoFixtureId[]) {
      const scene = buildHdCafeScene(DEMO_FIXTURE_MAP[id], { calendarDate: "2026-05-10" });
      const sim = createInitialHdSimulation(scene, { localDate: "2026-05-10", localHour: 12 });
      const standaloneStools = scene.entities.filter(
        (e) => e.spriteId === "hd_stool_red" || e.spriteId === "hd_stool_blue",
      );
      const occupiedSeats = scene.seats.filter((s) => s.occupied);
      const emptySeats = scene.seats.filter((s) => !s.occupied);

      expect(standaloneStools.length).toBe(emptySeats.length);
      expect(sim.npcs.filter((n) => n.role === "seated_customer").length).toBe(occupiedSeats.length);
      for (const seat of occupiedSeats) {
        expect(
          standaloneStools.find((s) => Math.abs(s.x - seat.x) < 18 && Math.abs(s.y - seat.y) < 12),
        ).toBeUndefined();
      }
    }
  });

  it("assigns deterministic diverse wardrobes without adjacent duplicates", () => {
    const pool = [...HD_STUDENT_WARDROBE_POOL, ...HD_LOCAL_WARDROBE_POOL];
    const runA = assignDeterministicWardrobes(10, pool, createRng(12345));
    const runB = assignDeterministicWardrobes(10, pool, createRng(12345));
    expect(runA).toEqual(runB);
    expect(new Set(runA).size).toBeGreaterThanOrEqual(8);
    for (let i = 1; i < runA.length; i++) {
      expect(runA[i]).not.toBe(runA[i - 1]);
    }
  });

  it("keeps pedestrian promenade clear of props, tables, and seated customers", () => {
    const scene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], { calendarDate: "2026-05-10" });
    const sim = createInitialHdSimulation(scene, { localDate: "2026-05-10", localHour: 12 });
    const promenadeTop = Math.min(HD_WALKER_LANE_Y.west, HD_WALKER_LANE_Y.east) - 10;

    for (const entity of scene.entities) {
      if (entity.renderPass !== "ySorted") continue;
      if (entity.spriteId === "hd_utility_pole") continue;
      expect(entity.y, `${entity.id} encroaches promenade`).toBeLessThan(promenadeTop);
    }

    for (const npc of sim.npcs) {
      if (npc.walking) {
        expect(npc.y).toBeGreaterThanOrEqual(HD_WALKER_LANE_Y.west);
        expect(npc.y).toBeLessThanOrEqual(HD_SIDEWALK_MAX_Y - 4);
      } else {
        expect(npc.y, `${npc.id} blocks walking lane`).toBeLessThan(promenadeTop);
      }
    }
  });

  it("ships articulated 4-frame animations for female owner, bus-stop girl, and diverse wardrobes", () => {
    const charSheet = decodeRgbaPng(path.resolve(process.cwd(), "public/assets/hd-v1/hd-characters-sheet.png"));
    const wardrobeSheet = decodeRgbaPng(path.resolve(process.cwd(), "public/assets/hd-v1/hd-wardrobe-sheet.png"));

    const charIds: HdSpriteId[] = [
      "hd_owner_pour",
      "hd_owner_wipe",
      "hd_owner_serve",
      "hd_owner_idle",
      "hd_owner_walk",
      "hd_bus_girl_phone",
      "hd_bus_girl_read",
      "hd_bus_girl_walk",
    ];
    for (const id of charIds) {
      const meta = getHdSpriteMeta(id);
      expect(meta.animation?.frames, `${id} should have 4 frames`).toBe(4);
      const f0 = extractFrameRgba(charSheet, id, 0);
      const f1 = extractFrameRgba(charSheet, id, 1);
      const f2 = extractFrameRgba(charSheet, id, 2);
      expect(countDiffPixels(f0, f1), `${id} f0 vs f1`).toBeGreaterThan(10);
      expect(countDiffPixels(f0, f2), `${id} f0 vs f2`).toBeGreaterThan(10);
      for (const dy of [-1, 0, 1]) {
        expect(isPureTranslation(f0, f1, meta.w, meta.h, 0, dy)).toBe(false);
      }
    }

    for (const id of [
      "hd_wardrobe_blue_polo",
      "hd_wardrobe_windbreaker",
      "hd_wardrobe_hoodie",
      "hd_wardrobe_tshirt_skirt",
      "hd_wardrobe_varsity",
      "hd_wardrobe_white_shirt",
      "hd_wardrobe_market_adult",
      "hd_wardrobe_casual_man",
    ] as HdSpriteId[]) {
      const meta = getHdSpriteMeta(id);
      expect(meta.animation?.frames).toBe(4);
      const f0 = extractFrameRgba(wardrobeSheet, id, 0);
      const f1 = extractFrameRgba(wardrobeSheet, id, 1);
      expect(countDiffPixels(f0, f1), `${id} f0 vs f1`).toBeGreaterThan(20);
    }
  });

  it("validates vehicle lanes and bus-bay clearance strictly below sidewalk", () => {
    const roadCheck = validateHdTrafficClearance(HD_ROAD_LANES, HD_VEHICLE_SPRITE_IDS, HD_SIDEWALK_MAX_Y, HD_WORLD_HEIGHT);
    expect(roadCheck.issues).toEqual([]);
    expect(roadCheck.valid).toBe(true);

    const busCheck = validateHdBusBayClearance();
    expect(busCheck.issues).toEqual([]);
    expect(busCheck.valid).toBe(true);
  });

  it("steps 20s simulation deterministically with animals alive at zero activity and safe traffic spacing", () => {
    const quietScene = buildHdCafeScene(DEMO_FIXTURE_MAP["no-activity"], { calendarDate: "2026-05-10" });
    const quietSim = createInitialHdSimulation(quietScene, { localDate: "2026-05-10", localHour: 12 });
    expect(quietSim.animals.length).toBe(4);
    expect(quietSim.residents.cafeOwner.present).toBe(true);
    expect(quietSim.residents.busStop.girlState).toBe("waiting");

    const highScene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], { calendarDate: "2026-05-10" });
    const simA = createInitialHdSimulation(highScene, { localDate: "2026-05-10", localHour: 12 });
    const simB = createInitialHdSimulation(highScene, { localDate: "2026-05-10", localHour: 12 });

    for (let i = 0; i < 200; i++) stepHdSimulation(simA, 100, true);
    for (let i = 0; i < 1000; i++) stepHdSimulation(simB, HD_SIMULATION_CAPS.FIXED_STEP_MS, true);

    expect(simA.elapsedMs).toBe(20_000);
    expect(projectHdSimulationEntities(simA)).toEqual(projectHdSimulationEntities(simB));

    for (const laneName of ["west", "east"] as const) {
      const lv = simA.traffic.filter((v) => v.lane === laneName);
      for (let i = 0; i < lv.length; i++) {
        for (let j = i + 1; j < lv.length; j++) {
          expect(Math.abs(lv[i]!.x - lv[j]!.x)).toBeGreaterThanOrEqual(
            HD_SIMULATION_CAPS.HARD_VEHICLE_STOP_GAP,
          );
        }
      }
    }
  });
});
