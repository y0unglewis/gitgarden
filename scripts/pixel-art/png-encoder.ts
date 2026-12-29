import zlib from "node:zlib";

// Precomputed CRC32 lookup table for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buffers: Uint8Array[]): number {
  let c = 0xffffffff;
  for (const buf of buffers) {
    for (let i = 0; i < buf.length; i++) {
      const byte = buf[i] ?? 0;
      c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function uint32BE(value: number): Buffer {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(value >>> 0, 0);
  return b;
}

function makeChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = uint32BE(data.length);
  const crc = crc32([typeBuf, data]);
  return Buffer.concat([lenBuf, typeBuf, data, uint32BE(crc)]);
}

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/**
 * Encodes an RGBA Uint8ClampedArray into a lossless PNG Buffer.
 * Automatically uses indexed PNG8 (colorType=3 + tRNS) when unique colors <= 256
 * for compact, artifact-free pixel art files.
 */
export function encodePng(
  width: number,
  height: number,
  rgba: Uint8ClampedArray,
): Buffer {
  if (rgba.length !== width * height * 4) {
    throw new Error(
      `Invalid RGBA buffer size: expected ${width * height * 4}, got ${rgba.length}`,
    );
  }

  // Attempt lossless palette quantization (only if <= 256 exact unique RGBA entries)
  const paletteMap = new Map<number, number>();
  const paletteEntries: number[] = [];
  let canIndex = true;

  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;
    const a = rgba[i + 3] ?? 0;
    const packed = ((r << 24) | (g << 16) | (b << 8) | a) >>> 0;
    if (!paletteMap.has(packed)) {
      if (paletteEntries.length >= 256) {
        canIndex = false;
        break;
      }
      paletteMap.set(packed, paletteEntries.length);
      paletteEntries.push(packed);
    }
  }

  if (canIndex && paletteEntries.length > 0) {
    // Move entries with alpha < 255 to the front so tRNS chunk can be minimal
    const sortedEntries = [...paletteEntries].sort((pa, pb) => {
      const aa = pa & 0xff;
      const ab = pb & 0xff;
      if (aa < 255 && ab === 255) return -1;
      if (aa === 255 && ab < 255) return 1;
      return 0;
    });

    const sortedMap = new Map<number, number>();
    sortedEntries.forEach((p, idx) => sortedMap.set(p, idx));

    const plte = Buffer.alloc(sortedEntries.length * 3);
    let lastTransIndex = -1;
    for (let i = 0; i < sortedEntries.length; i++) {
      const p = sortedEntries[i] ?? 0;
      plte[i * 3] = (p >>> 24) & 0xff;
      plte[i * 3 + 1] = (p >>> 16) & 0xff;
      plte[i * 3 + 2] = (p >>> 8) & 0xff;
      if ((p & 0xff) < 255) {
        lastTransIndex = i;
      }
    }

    const raw = Buffer.alloc(height * (1 + width));
    for (let y = 0; y < height; y++) {
      const rowOffset = y * (1 + width);
      raw[rowOffset] = 0; // filter: None
      for (let x = 0; x < width; x++) {
        const src = (y * width + x) * 4;
        const packed =
          (((rgba[src] ?? 0) << 24) |
            ((rgba[src + 1] ?? 0) << 16) |
            ((rgba[src + 2] ?? 0) << 8) |
            (rgba[src + 3] ?? 0)) >>>
          0;
        raw[rowOffset + 1 + x] = sortedMap.get(packed) ?? 0;
      }
    }

    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 3; // indexed color
    ihdr[10] = 0; // compression
    ihdr[11] = 0; // filter
    ihdr[12] = 0; // interlace

    const chunks: Buffer[] = [
      PNG_SIGNATURE,
      makeChunk("IHDR", ihdr),
      makeChunk("PLTE", plte),
    ];

    if (lastTransIndex >= 0) {
      const trns = Buffer.alloc(lastTransIndex + 1);
      for (let i = 0; i <= lastTransIndex; i++) {
        trns[i] = (sortedEntries[i] ?? 0) & 0xff;
      }
      chunks.push(makeChunk("tRNS", trns));
    }

    const compressed = zlib.deflateSync(raw, { level: 9 });
    chunks.push(makeChunk("IDAT", compressed));
    chunks.push(makeChunk("IEND", Buffer.alloc(0)));
    return Buffer.concat(chunks);
  }

  // Fallback: lossless truecolor RGBA PNG
  const stride = width * 4;
  const raw = Buffer.alloc(height * (1 + stride));
  for (let y = 0; y < height; y++) {
    const rowOffset = y * (1 + stride);
    raw[rowOffset] = 0; // filter: None
    for (let i = 0; i < stride; i++) {
      raw[rowOffset + 1 + i] = rgba[y * stride + i] ?? 0;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}
