import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import { HD_ASSET_SHEETS, getHdSpriteMeta, type HdSheetId } from "@/hd/hd-registry";
import { drawVehicleLamps } from "@/hd/hd-renderer";
import { HD_ROAD_LANES } from "@/hd/hd-scene";
import {
  computeHeadlightTransform,
  computeVehicleShadowRect,
  getHdVehicleRig,
  vehicleLamps,
  type HdVehicleSpriteId,
} from "@/hd/hd-vehicle";
import type { LoadedHdAtlas } from "@/hd/hd-loader";

/** Minimal RGBA PNG decoder supporting colorType 6 (RGBA) and colorType 3 (indexed PLTE+tRNS). */
function decodePngRgba(filePath: string): { width: number; height: number; data: Buffer } {
  const buf = fs.readFileSync(filePath);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf[25]!;
  const idat: Buffer[] = [];
  let palette: Buffer | null = null;
  let trns: Buffer | null = null;

  let offset = 8;
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const chunk = buf.subarray(offset + 8, offset + 8 + length);
    if (type === "IDAT") idat.push(chunk);
    else if (type === "PLTE") palette = chunk;
    else if (type === "tRNS") trns = chunk;
    offset += 12 + length;
  }

  const bpp = colorType === 6 ? 4 : 1;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const out = Buffer.alloc(height * width * 4);
  const prev = Buffer.alloc(stride);

  const paeth = (a: number, b: number, c: number) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]!;
    const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const left = i >= bpp ? line[i - bpp]! : 0;
      const up = prev[i]!;
      const upLeft = i >= bpp ? prev[i - bpp]! : 0;
      if (filter === 1) line[i] = (line[i]! + left) & 0xff;
      else if (filter === 2) line[i] = (line[i]! + up) & 0xff;
      else if (filter === 3) line[i] = (line[i]! + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) line[i] = (line[i]! + paeth(left, up, upLeft)) & 0xff;
    }
    line.copy(prev);

    if (colorType === 6) {
      line.copy(out, y * width * 4);
    } else if (colorType === 3 && palette) {
      for (let x = 0; x < width; x++) {
        const idx = line[x]!;
        const di = (y * width + x) * 4;
        out[di] = palette[idx * 3]!;
        out[di + 1] = palette[idx * 3 + 1]!;
        out[di + 2] = palette[idx * 3 + 2]!;
        out[di + 3] = trns && idx < trns.length ? trns[idx]! : 255;
      }
    }
  }
  return { width, height, data: out };
}

function createMockCtx() {
  const ops: Array<{ op: string; args: unknown[] }> = [];
  const ctx = {
    globalCompositeOperation: "source-over",
    globalAlpha: 1,
    fillStyle: "#000000",
    save: () => ops.push({ op: "save", args: [] }),
    restore: () => ops.push({ op: "restore", args: [] }),
    translate: (...args: unknown[]) => ops.push({ op: "translate", args }),
    scale: (...args: unknown[]) => ops.push({ op: "scale", args }),
    drawImage: (...args: unknown[]) => ops.push({ op: "drawImage", args }),
    fillRect: (...args: unknown[]) => ops.push({ op: "fillRect", args }),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops };
}

function createDummyAtlas(): LoadedHdAtlas {
  const sheet = { width: 1024, height: 1024 } as unknown as CanvasImageSource;
  return {
    sheets: { hdGroundFg: sheet },
    missing: new Set(),
    status: "ready",
  };
}

describe("HD vehicle lamps, rigs, shadows, and renderer transforms", () => {
  for (const spriteId of ["hd_rider_scooter", "hd_rider_delivery"] as const) {
    for (const lane of Object.values(HD_ROAD_LANES)) {
      it(`${spriteId} dir ${lane.dir}: headlight leads, tail light trails`, () => {
        const l = vehicleLamps({ spriteId, x: 500, y: 700, flipX: lane.flipX })!;
        expect(l.forward).toBe(lane.dir);
        expect((l.head.x - 500) * lane.dir).toBeGreaterThan(0);
        expect((l.tail.x - 500) * lane.dir).toBeLessThan(0);
      });
    }
  }

  it("bus closed and open variants face west and share identical lamp coordinates", () => {
    const closed = vehicleLamps({ spriteId: "hd_city_bus_closed", x: 1200, y: 746 })!;
    const open = vehicleLamps({ spriteId: "hd_city_bus_open", x: 1200, y: 746 })!;
    expect(closed.forward).toBe(-1);
    expect(open).toEqual(closed);
    expect(closed.head.x).toBeLessThan(1200);
    expect(closed.tail.x).toBeGreaterThan(1200);
  });

  it("attaches every head and tail lamp offset directly onto opaque vehicle pixels", () => {
    const vehicles: HdVehicleSpriteId[] = [
      "hd_rider_scooter",
      "hd_rider_delivery",
      "hd_city_bus_closed",
      "hd_city_bus_open",
    ];
    const cache = new Map<string, { width: number; height: number; data: Buffer }>();
    const loadSheet = (sheetId: HdSheetId) => {
      const sheetMeta = HD_ASSET_SHEETS[sheetId];
      if (!cache.has(sheetId)) {
        const abs = path.resolve(process.cwd(), "public", sheetMeta.url.replace(/^\//, ""));
        cache.set(sheetId, decodePngRgba(abs));
      }
      return cache.get(sheetId)!;
    };

    for (const spriteId of vehicles) {
      const rig = getHdVehicleRig(spriteId)!;
      const meta = getHdSpriteMeta(spriteId);
      const sheet = loadSheet(meta.sheet);

      const headX = meta.anchorX + rig.head[0];
      const headY = meta.anchorY + rig.head[1];
      const tailX = meta.anchorX + rig.tail[0];
      const tailY = meta.anchorY + rig.tail[1];

      expect(headX, `${spriteId} headX in bounds`).toBeGreaterThanOrEqual(0);
      expect(headX, `${spriteId} headX in bounds`).toBeLessThan(meta.w);
      expect(tailX, `${spriteId} tailX in bounds`).toBeGreaterThanOrEqual(0);
      expect(tailX, `${spriteId} tailX in bounds`).toBeLessThan(meta.w);

      const headAlpha = sheet.data[((meta.y + headY) * sheet.width + (meta.x + headX)) * 4 + 3]!;
      const tailAlpha = sheet.data[((meta.y + tailY) * sheet.width + (meta.x + tailX)) * 4 + 3]!;
      expect(headAlpha, `${spriteId} head pixel opaque at (${headX},${headY})`).toBeGreaterThan(200);
      expect(tailAlpha, `${spriteId} tail pixel opaque at (${tailX},${tailY})`).toBeGreaterThan(200);
    }
  });

  it("emits no vehicle lamp draws during day or dawn", () => {
    const atlas = createDummyAtlas();
    for (const mode of ["day", "dawn"] as const) {
      const { ctx, ops } = createMockCtx();
      drawVehicleLamps(ctx, { spriteId: "hd_rider_scooter", x: 500, y: 796, flipX: false }, atlas, mode);
      expect(ops).toEqual([]);
    }
  });

  it("applies exact mirrored transforms at dusk/night for both lanes and bus variants", () => {
    const atlas = createDummyAtlas();
    const cone = getHdSpriteMeta("hd_headlight_cone");

    // Eastbound scooter (native east, flipX=false -> scaleX=-1 flips west-pointing cone east)
    const east = createMockCtx();
    drawVehicleLamps(
      east.ctx,
      { spriteId: "hd_rider_scooter", x: 600, y: 796, flipX: false },
      atlas,
      "night",
    );
    const eastTx = computeHeadlightTransform(
      { spriteId: "hd_rider_scooter", x: 600, y: 796, flipX: false },
      cone.anchorX,
      cone.anchorY,
    )!;
    expect(east.ops).toContainEqual({ op: "translate", args: [eastTx.tx, eastTx.ty] });
    expect(east.ops).toContainEqual({ op: "scale", args: [-1, 1] });
    expect(east.ops.some((o) => o.op === "drawImage" && o.args[5] === -cone.anchorX)).toBe(true);

    // Westbound delivery (native east, flipX=true -> scaleX=1 keeps cone pointing west)
    const west = createMockCtx();
    drawVehicleLamps(
      west.ctx,
      { spriteId: "hd_rider_delivery", x: 900, y: 762, flipX: true },
      atlas,
      "dusk",
    );
    const westTx = computeHeadlightTransform(
      { spriteId: "hd_rider_delivery", x: 900, y: 762, flipX: true },
      cone.anchorX,
      cone.anchorY,
    )!;
    expect(west.ops).toContainEqual({ op: "translate", args: [westTx.tx, westTx.ty] });
    expect(west.ops).toContainEqual({ op: "scale", args: [1, 1] });

    // Bus open & closed (native west, flipX=false -> scaleX=1 keeps cone pointing west)
    for (const busId of ["hd_city_bus_closed", "hd_city_bus_open"] as const) {
      const bus = createMockCtx();
      drawVehicleLamps(bus.ctx, { spriteId: busId, x: 2448, y: 746, flipX: false }, atlas, "night");
      const busTx = computeHeadlightTransform(
        { spriteId: busId, x: 2448, y: 746, flipX: false },
        cone.anchorX,
        cone.anchorY,
      )!;
      expect(bus.ops).toContainEqual({ op: "translate", args: [busTx.tx, busTx.ty] });
      expect(bus.ops).toContainEqual({ op: "scale", args: [1, 1] });
    }
  });

  it("aligns directional wheelbase shadows consistently across all lighting modes", () => {
    const dawn = computeVehicleShadowRect({ spriteId: "hd_rider_scooter", x: 500, y: 796 }, "dawn")!;
    const day = computeVehicleShadowRect({ spriteId: "hd_rider_scooter", x: 500, y: 796 }, "day")!;
    const dusk = computeVehicleShadowRect({ spriteId: "hd_rider_scooter", x: 500, y: 796 }, "dusk")!;
    const night = computeVehicleShadowRect({ spriteId: "hd_rider_scooter", x: 500, y: 796 }, "night")!;

    expect(dawn.x).toBeLessThan(night.x);
    expect(day.x).toBeGreaterThan(night.x);
    expect(dusk.x).toBeGreaterThan(day.x);

    const busShadow = computeVehicleShadowRect({ spriteId: "hd_city_bus_closed", x: 2448, y: 746 }, "day")!;
    expect(busShadow.w).toBeGreaterThan(day.w * 2);
  });
});
