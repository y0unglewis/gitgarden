import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import { DEMO_FIXTURE_MAP, type DemoFixtureId } from "@/domain/activity/fixtures";
import { parsePreviewParams } from "@/domain/preview-params";
import {
  getHdSpriteMeta,
  HD_SIDEWALK_MAX_Y,
  HD_SPRITE_REGISTRY,
  HD_WORLD_HEIGHT,
  HD_WORLD_WIDTH,
  validateHdAssetRegistry,
  type HdSpriteId,
} from "@/hd/hd-registry";
import {
  buildHdCafeScene,
  HD_ROAD_LANES,
  HD_VEHICLE_SPRITE_IDS,
  HD_WALKER_LANE_Y,
  sortHdEntities,
  validateHdTrafficClearance,
} from "@/hd/hd-scene";
import {
  createInitialHdSimulation,
  HD_SIMULATION_CAPS,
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
  if (bitDepth !== 8 || colorType !== 6) {
    throw new Error(`Expected 8-bit RGBA PNG, got bitDepth=${bitDepth} colorType=${colorType}`);
  }
  const idatChunks: Buffer[] = [];
  let offset = 8;
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    if (type === "IDAT") {
      idatChunks.push(buf.subarray(offset + 8, offset + 8 + length));
    }
    if (type === "IEND") break;
    offset += 12 + length;
  }
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bpp = 4;
  const stride = width * bpp;
  const data = new Uint8Array(width * height * bpp);

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]!;
    const rowStart = y * (stride + 1) + 1;
    const dstStart = y * stride;
    for (let i = 0; i < stride; i++) {
      const x = raw[rowStart + i]!;
      const a = i >= bpp ? data[dstStart + i - bpp]! : 0;
      const b = y > 0 ? data[dstStart - stride + i]! : 0;
      const c = y > 0 && i >= bpp ? data[dstStart - stride + i - bpp]! : 0;
      let val = x;
      if (filter === 1) val = (x + a) & 0xff;
      else if (filter === 2) val = (x + b) & 0xff;
      else if (filter === 3) val = (x + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (x + paethPredictor(a, b, c)) & 0xff;
      data[dstStart + i] = val;
    }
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

describe("Phase 2.1A.1 HD Cà Phê Hẻm prototype", () => {
  it("validates every HD sprite sheet and frame bounding box/anchor", () => {
    const result = validateHdAssetRegistry();
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect("hd_cafe_counter" in HD_SPRITE_REGISTRY).toBe(false);
    expect("hd_cafe_counter_front" in HD_SPRITE_REGISTRY).toBe(true);
  });

  it("parses ?art=hd preview param safely and defaults invalid inputs to legacy", () => {
    expect(parsePreviewParams("?art=hd").artMode).toBe("hd");
    expect(parsePreviewParams("").artMode).toBe("legacy");
    expect(parsePreviewParams("?art=3d").artMode).toBe("legacy");
    expect(parsePreviewParams("?art=__proto__").artMode).toBe("legacy");
  });

  it("builds deterministic scenes, preserves layout across 4 lighting modes, and varies by activity", () => {
    const quiet = buildHdCafeScene(DEMO_FIXTURE_MAP["no-activity"], {
      lightingMode: "day",
      calendarDate: "2026-05-10",
    });
    const low = buildHdCafeScene(DEMO_FIXTURE_MAP["low-activity"], {
      lightingMode: "day",
      calendarDate: "2026-05-10",
    });
    const highDay = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], {
      lightingMode: "day",
      calendarDate: "2026-05-10",
    });
    const highDusk = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], {
      lightingMode: "dusk",
      calendarDate: "2026-05-10",
    });
    const highNight = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], {
      lightingMode: "night",
      calendarDate: "2026-05-10",
    });

    expect(highDay.width).toBe(HD_WORLD_WIDTH);
    expect(highDay.height).toBe(HD_WORLD_HEIGHT);
    expect(quiet.cafeOpen).toBe(false);
    expect(quiet.entities.some((e) => e.spriteId === "hd_cafe_facade_quiet")).toBe(true);
    expect(quiet.activeTableIds.length).toBe(0);

    expect(low.cafeOpen).toBe(true);
    expect(low.activeTableIds.length).toBe(1);
    expect(highDay.activeTableIds.length).toBe(3);

    // Exact same geometry, seat ownership & seed across lighting transitions
    expect(highDusk.seed).toBe(highDay.seed);
    expect(highNight.seed).toBe(highDay.seed);
    expect(highDusk.entities).toEqual(highDay.entities);
    expect(highNight.entities).toEqual(highDay.entities);
    expect(highDusk.seats).toEqual(highDay.seats);
  });

  it("enforces single unified café counter ownership with barista occluded behind counter", () => {
    const scene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], { lightingMode: "dusk" });
    const counters = scene.entities.filter((e) => e.spriteId === "hd_cafe_counter_front");
    expect(counters.length).toBe(1);
    expect(counters[0]!.id).toBe("hd_prop_cafe_counter");

    const sim = createInitialHdSimulation(scene);
    const dynamic = projectHdSimulationEntities(sim);
    const barista = dynamic.find((e) => e.id.startsWith("hd_barista_"));
    expect(barista).toBeDefined();

    const sorted = sortHdEntities([counters[0]!, barista!]);
    expect(sorted[0]!.id).toBe(barista!.id);

    const fg = scene.entities.filter((e) => e.renderPass === "foreground");
    expect(fg.length).toBeGreaterThanOrEqual(2);
  });

  it("prevents duplicate stools under seated customers across all 6 fixtures", () => {
    const fixtureIds = Object.keys(DEMO_FIXTURE_MAP) as DemoFixtureId[];
    for (const id of fixtureIds) {
      const scene = buildHdCafeScene(DEMO_FIXTURE_MAP[id], { calendarDate: "2026-05-10" });
      const sim = createInitialHdSimulation(scene);
      const standaloneStools = scene.entities.filter(
        (e) => e.spriteId === "hd_stool_red" || e.spriteId === "hd_stool_blue",
      );
      const occupiedSeats = scene.seats.filter((s) => s.occupied);
      const emptySeats = scene.seats.filter((s) => !s.occupied);

      expect(standaloneStools.length).toBe(emptySeats.length);
      expect(sim.npcs.filter((n) => n.role === "seated_customer").length).toBe(occupiedSeats.length);

      for (const seat of occupiedSeats) {
        const overlappingStool = standaloneStools.find((s) => Math.abs(s.x - seat.x) < 18 && Math.abs(s.y - seat.y) < 12);
        expect(overlappingStool).toBeUndefined();
      }
      for (const seat of emptySeats) {
        const matchingStool = standaloneStools.find((s) => s.x === seat.x && s.y === seat.y);
        expect(matchingStool).toBeDefined();
      }
    }
  });

  it("keeps pedestrian promenade lanes clear of tables, props, vehicles, and seated customers", () => {
    const scene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], { calendarDate: "2026-05-10" });
    const sim = createInitialHdSimulation(scene);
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

    for (const animal of sim.animals) {
      expect(animal.y).toBeLessThan(promenadeTop);
    }
  });

  it("ships articulated 4-frame character animations that are not pure whole-sprite translations", () => {
    const sheetPath = path.resolve(process.cwd(), "public/assets/hd-v1/hd-characters-sheet.png");
    const sheet = decodeRgbaPng(sheetPath);
    const articulatedIds: HdSpriteId[] = [
      "hd_barista_pour",
      "hd_barista_wipe",
      "hd_customer_student_sit",
      "hd_customer_hoodie_sit",
      "hd_student_girl_idle",
      "hd_student_boy_walk",
      "hd_pedestrian_walk",
    ];

    for (const id of articulatedIds) {
      const meta = getHdSpriteMeta(id);
      expect(meta.animation?.frames, `${id} should have 4 frames`).toBe(4);
      const f0 = extractFrameRgba(sheet, id, 0);
      const f1 = extractFrameRgba(sheet, id, 1);
      const f2 = extractFrameRgba(sheet, id, 2);
      const f3 = extractFrameRgba(sheet, id, 3);

      expect(countDiffPixels(f0, f1), `${id} f0 vs f1`).toBeGreaterThan(12);
      expect(countDiffPixels(f0, f2), `${id} f0 vs f2`).toBeGreaterThan(12);
      expect(countDiffPixels(f1, f3), `${id} f1 vs f3`).toBeGreaterThan(10);

      for (const dy of [-1, 0, 1]) {
        expect(isPureTranslation(f0, f1, meta.w, meta.h, 0, dy), `${id} f1 is pure shift (0,${dy})`).toBe(false);
        expect(isPureTranslation(f0, f2, meta.w, meta.h, 0, dy), `${id} f2 is pure shift (0,${dy})`).toBe(false);
      }
    }
  });

  it("validates HD vehicle lane clearance and detects encroaching lanes", () => {
    const valid = validateHdTrafficClearance(
      HD_ROAD_LANES,
      HD_VEHICLE_SPRITE_IDS,
      HD_SIDEWALK_MAX_Y,
      HD_WORLD_HEIGHT,
    );
    expect(valid.issues).toEqual([]);
    expect(valid.valid).toBe(true);

    const invalid = validateHdTrafficClearance(
      { west: { y: 700 }, east: HD_ROAD_LANES.east },
      HD_VEHICLE_SPRITE_IDS,
      HD_SIDEWALK_MAX_Y,
      HD_WORLD_HEIGHT,
    );
    expect(invalid.valid).toBe(false);
  });

  it("scales neighborhood density monotonically across activity tiers", () => {
    const counts = (["no-activity", "low-activity", "medium-activity", "high-activity"] as const).map(
      (id) => {
        const scene = buildHdCafeScene(DEMO_FIXTURE_MAP[id], { calendarDate: "2026-05-10" });
        const sim = createInitialHdSimulation(scene);
        return {
          id,
          npcs: sim.npcs.length,
          seated: sim.npcs.filter((n) => n.role === "seated_customer").length,
          traffic: sim.traffic.length,
          animals: sim.animals.length,
        };
      },
    );

    expect(counts[0]!.seated).toBe(0);
    expect(counts[0]!.animals).toBe(2);
    expect(counts[1]!.npcs).toBeGreaterThan(counts[0]!.npcs);
    expect(counts[2]!.npcs).toBeGreaterThan(counts[1]!.npcs);
    expect(counts[3]!.npcs).toBeGreaterThan(counts[2]!.npcs);
    expect(counts[3]!.seated).toBe(6);
    expect(counts[3]!.traffic).toBeGreaterThanOrEqual(counts[1]!.traffic);
  });

  it("steps HD simulation deterministically for 12s with valid lanes and safe vehicle spacing", () => {
    const quietScene = buildHdCafeScene(DEMO_FIXTURE_MAP["no-activity"], { calendarDate: "2026-05-10" });
    const quietSim = createInitialHdSimulation(quietScene);
    expect(quietSim.animals.length).toBe(2);

    const highScene = buildHdCafeScene(DEMO_FIXTURE_MAP["high-activity"], { calendarDate: "2026-05-10" });
    const simA = createInitialHdSimulation(highScene);
    const simB = createInitialHdSimulation(highScene);

    for (let i = 0; i < 120; i++) {
      stepHdSimulation(simA, 100);
    }
    for (let i = 0; i < 600; i++) {
      stepHdSimulation(simB, HD_SIMULATION_CAPS.FIXED_STEP_MS);
    }

    expect(simA.elapsedMs).toBe(12_000);
    expect(simA.elapsedMs).toBe(simB.elapsedMs);
    expect(projectHdSimulationEntities(simA)).toEqual(projectHdSimulationEntities(simB));

    for (const npc of simA.npcs) {
      if (npc.walking) {
        expect(npc.y).toBeGreaterThanOrEqual(HD_WALKER_LANE_Y.west);
        expect(npc.y).toBeLessThanOrEqual(HD_SIDEWALK_MAX_Y - 4);
      }
    }
    for (const animal of simA.animals) {
      expect(animal.y).toBeLessThanOrEqual(HD_SIDEWALK_MAX_Y);
    }
    for (const laneName of ["west", "east"] as const) {
      const laneVehicles = simA.traffic.filter((v) => v.lane === laneName);
      for (const v of laneVehicles) {
        const meta = getHdSpriteMeta(v.spriteId);
        expect(v.y - meta.anchorY).toBeGreaterThan(HD_SIDEWALK_MAX_Y);
      }
      for (let i = 0; i < laneVehicles.length; i++) {
        for (let j = i + 1; j < laneVehicles.length; j++) {
          expect(Math.abs(laneVehicles[i]!.x - laneVehicles[j]!.x)).toBeGreaterThanOrEqual(
            HD_SIMULATION_CAPS.HARD_VEHICLE_STOP_GAP,
          );
        }
      }
    }
    expect(simA.traffic.length).toBeLessThanOrEqual(HD_SIMULATION_CAPS.MAX_TRAFFIC);
  });
});
