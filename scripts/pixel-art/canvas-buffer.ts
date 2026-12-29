export type RgbaTuple = readonly [number, number, number, number];
export type ColorInput = string | RgbaTuple;

export function parseColor(input: ColorInput): RgbaTuple {
  if (typeof input !== "string") {
    return input;
  }
  const clean = input.startsWith("#") ? input.slice(1) : input;
  if (clean.length === 6) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    return [r, g, b, 255];
  }
  if (clean.length === 8) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    const a = Number.parseInt(clean.slice(6, 8), 16);
    return [r, g, b, a];
  }
  throw new Error(`Unsupported color format: ${input}`);
}

export function withAlpha(hex: string, alpha: number): RgbaTuple {
  const [r, g, b] = parseColor(hex);
  return [r, g, b, Math.max(0, Math.min(255, Math.round(alpha * 255)))];
}

export function seededHash(x: number, y: number, seed = 1337): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

// Crisp 4x5 uppercase pixel font + Vietnamese diacritics for signage ("CÀ PHÊ HẺM")
const PIXEL_FONT_4X5: Record<string, string[]> = {
  A: ["0110", "1001", "1111", "1001", "1001"],
  B: ["1110", "1001", "1110", "1001", "1110"],
  C: ["0111", "1000", "1000", "1000", "0111"],
  D: ["1110", "1001", "1001", "1001", "1110"],
  E: ["1111", "1000", "1110", "1000", "1111"],
  F: ["1111", "1000", "1110", "1000", "1000"],
  G: ["0111", "1000", "1011", "1001", "0111"],
  H: ["1001", "1001", "1111", "1001", "1001"],
  I: ["111", "010", "010", "010", "111"],
  K: ["1001", "1010", "1100", "1010", "1001"],
  L: ["1000", "1000", "1000", "1000", "1111"],
  M: ["10001", "11011", "10101", "10001", "10001"],
  N: ["1001", "1101", "1011", "1001", "1001"],
  O: ["0110", "1001", "1001", "1001", "0110"],
  P: ["1110", "1001", "1110", "1000", "1000"],
  R: ["1110", "1001", "1110", "1010", "1001"],
  S: ["0111", "1000", "0110", "0001", "1110"],
  T: ["111", "010", "010", "010", "010"],
  U: ["1001", "1001", "1001", "1001", "0110"],
  V: ["1001", "1001", "1001", "0110", "0110"],
  X: ["1001", "0110", "0110", "0110", "1001"],
  Y: ["101", "101", "010", "010", "010"],
  "0": ["0110", "1001", "1001", "1001", "0110"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["1110", "0001", "0110", "1000", "1111"],
  "3": ["1110", "0001", "0110", "0001", "1110"],
  "4": ["1001", "1001", "1111", "0001", "0001"],
  "5": ["1111", "1000", "1110", "0001", "1110"],
  "6": ["0111", "1000", "1110", "1001", "0110"],
  "7": ["1111", "0001", "0010", "0100", "0100"],
  "8": ["0110", "1001", "0110", "1001", "0110"],
  "9": ["0110", "1001", "0111", "0001", "1110"],
  "-": ["000", "000", "111", "000", "000"],
  ".": ["0", "0", "0", "0", "1"],
  " ": ["00", "00", "00", "00", "00"],
};

// Diacritic marks rendered above the base 5px glyph (y-offset from top of glyph)
const DIACRITICS: Record<string, { base: string; marks: Array<[number, number]> }> = {
  "À": { base: "A", marks: [[1, -2], [2, -1]] },
  "Á": { base: "A", marks: [[2, -2], [1, -1]] },
  "Ả": { base: "A", marks: [[1, -2], [2, -2], [1, -1]] },
  "Â": { base: "A", marks: [[1, -2], [2, -2], [0, -1], [3, -1]] },
  "Ê": { base: "E", marks: [[1, -2], [2, -2], [0, -1], [3, -1]] },
  "É": { base: "E", marks: [[2, -2], [1, -1]] },
  "È": { base: "E", marks: [[1, -2], [2, -1]] },
  "Ẻ": { base: "E", marks: [[1, -3], [2, -3], [2, -2], [1, -1]] },
  "Ế": { base: "E", marks: [[1, -2], [2, -2], [3, -3]] },
  "Ì": { base: "I", marks: [[0, -2], [1, -1]] },
  "Ó": { base: "O", marks: [[2, -2], [1, -1]] },
  "Ò": { base: "O", marks: [[1, -2], [2, -1]] },
  "Đ": { base: "D", marks: [[0, 2], [1, 2]] },
  "Ạ": { base: "A", marks: [[1, 6], [2, 6]] },
  "Ữ": { base: "U", marks: [[4, 0], [1, -2], [2, -1], [3, -2]] },
  "Ử": { base: "U", marks: [[4, 0], [1, -2], [2, -2], [2, -1]] },
  "Ư": { base: "U", marks: [[4, 0]] },
  "Ơ": { base: "O", marks: [[4, 0]] },
  "Ỳ": { base: "Y", marks: [[0, -2], [1, -1]] },
  "Ị": { base: "I", marks: [[1, 6]] },
};

// Crisp 11x11 pixel kanji/kana bitmaps for Komorebi Bookshop ("木漏れ日")
const KANJI_11X11: Record<string, string[]> = {
  "木": [
    "00000100000",
    "00000100000",
    "00000100000",
    "11111111111",
    "00001110000",
    "00010101000",
    "00100100100",
    "01000100010",
    "10000100001",
    "00000100000",
    "00000100000",
  ],
  "漏": [
    "10001111111",
    "01001000001",
    "00001111111",
    "10001000000",
    "01001111111",
    "00010001000",
    "01011111111",
    "10010101011",
    "10010001001",
    "00010101011",
    "00010001010",
  ],
  "れ": [
    "00010000000",
    "00010001100",
    "01111010010",
    "00010100010",
    "00111000010",
    "01010000010",
    "10010000010",
    "00010000010",
    "00010000101",
    "00010000110",
    "00010000000",
  ],
  "日": [
    "01111111110",
    "01000000010",
    "01000000010",
    "01000000010",
    "01000000010",
    "01111111110",
    "01000000010",
    "01000000010",
    "01000000010",
    "01000000010",
    "01111111110",
  ],
};

export class PixelBuffer {
  public readonly width: number;
  public readonly height: number;
  public readonly data: Uint8ClampedArray;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  public inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  public set(x: number, y: number, color: ColorInput): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (!this.inBounds(ix, iy)) return;
    const [r, g, b, a] = parseColor(color);
    const idx = (iy * this.width + ix) * 4;
    this.data[idx] = r;
    this.data[idx + 1] = g;
    this.data[idx + 2] = b;
    this.data[idx + 3] = a;
  }

  public get(x: number, y: number): RgbaTuple {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (!this.inBounds(ix, iy)) return [0, 0, 0, 0];
    const idx = (iy * this.width + ix) * 4;
    return [
      this.data[idx] ?? 0,
      this.data[idx + 1] ?? 0,
      this.data[idx + 2] ?? 0,
      this.data[idx + 3] ?? 0,
    ];
  }

  public blend(x: number, y: number, color: ColorInput): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (!this.inBounds(ix, iy)) return;
    const [sr, sg, sb, sa] = parseColor(color);
    if (sa === 0) return;
    if (sa === 255) {
      this.set(ix, iy, [sr, sg, sb, 255]);
      return;
    }
    const idx = (iy * this.width + ix) * 4;
    const dr = this.data[idx] ?? 0;
    const dg = this.data[idx + 1] ?? 0;
    const db = this.data[idx + 2] ?? 0;
    const da = this.data[idx + 3] ?? 0;

    const sA = sa / 255;
    const dA = da / 255;
    const outA = sA + dA * (1 - sA);
    if (outA <= 0) return;

    this.data[idx] = Math.round((sr * sA + dr * dA * (1 - sA)) / outA);
    this.data[idx + 1] = Math.round((sg * sA + dg * dA * (1 - sA)) / outA);
    this.data[idx + 2] = Math.round((sb * sA + db * dA * (1 - sA)) / outA);
    this.data[idx + 3] = Math.round(outA * 255);
  }

  public rect(x: number, y: number, w: number, h: number, color: ColorInput, blendMode = false): void {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = x0 + Math.floor(w);
    const y1 = y0 + Math.floor(h);
    const rgba = parseColor(color);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        if (blendMode) {
          this.blend(px, py, rgba);
        } else {
          this.set(px, py, rgba);
        }
      }
    }
  }

  public outlineRect(x: number, y: number, w: number, h: number, color: ColorInput): void {
    this.rect(x, y, w, 1, color);
    this.rect(x, y + h - 1, w, 1, color);
    this.rect(x, y, 1, h, color);
    this.rect(x + w - 1, y, 1, h, color);
  }

  public ditherRect(
    x: number,
    y: number,
    w: number,
    h: number,
    colorA: ColorInput,
    colorB: ColorInput,
    density: "checker" | "sparse" | "dense" = "checker",
  ): void {
    const a = parseColor(colorA);
    const b = parseColor(colorB);
    for (let py = Math.floor(y); py < Math.floor(y + h); py++) {
      for (let px = Math.floor(x); px < Math.floor(x + w); px++) {
        let pickB = false;
        if (density === "checker") {
          pickB = (px + py) % 2 === 1;
        } else if (density === "sparse") {
          pickB = px % 2 === 0 && py % 2 === 0;
        } else {
          pickB = !(px % 2 === 0 && py % 2 === 0);
        }
        this.set(px, py, pickB ? b : a);
      }
    }
  }

  public speckle(
    x: number,
    y: number,
    w: number,
    h: number,
    color: ColorInput,
    probability: number,
    seed = 7,
    blendMode = false,
  ): void {
    const rgba = parseColor(color);
    for (let py = Math.floor(y); py < Math.floor(y + h); py++) {
      for (let px = Math.floor(x); px < Math.floor(x + w); px++) {
        if (seededHash(px, py, seed) < probability) {
          if (blendMode) {
            this.blend(px, py, rgba);
          } else {
            this.set(px, py, rgba);
          }
        }
      }
    }
  }

  public line(x0: number, y0: number, x1: number, y1: number, color: ColorInput, blendMode = false): void {
    let ix0 = Math.floor(x0);
    let iy0 = Math.floor(y0);
    const ix1 = Math.floor(x1);
    const iy1 = Math.floor(y1);
    const dx = Math.abs(ix1 - ix0);
    const sx = ix0 < ix1 ? 1 : -1;
    const dy = -Math.abs(iy1 - iy0);
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx + dy;
    const rgba = parseColor(color);

    while (true) {
      if (blendMode) this.blend(ix0, iy0, rgba);
      else this.set(ix0, iy0, rgba);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ix0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  public ellipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    color: ColorInput,
    blendMode = false,
  ): void {
    const rgba = parseColor(color);
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    const effRx = Math.max(0.5, rx);
    const effRy = Math.max(0.5, ry);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / effRx;
        const ny = (y - cy) / effRy;
        if (nx * nx + ny * ny <= 0.92) {
          if (blendMode) this.blend(x, y, rgba);
          else this.set(x, y, rgba);
        }
      }
    }
  }

  public blit(src: PixelBuffer, dx: number, dy: number, flipX = false): void {
    for (let sy = 0; sy < src.height; sy++) {
      for (let sx = 0; sx < src.width; sx++) {
        const px = flipX ? src.width - 1 - sx : sx;
        const c = src.get(px, sy);
        if (c[3] > 0) {
          this.blend(dx + sx, dy + sy, c);
        }
      }
    }
  }

  public measurePixelText(text: string, spacing = 1): number {
    let total = 0;
    const upper = text.toUpperCase();
    for (let i = 0; i < upper.length; i++) {
      const ch = upper[i] ?? " ";
      const diacritic = DIACRITICS[ch];
      const baseCh = diacritic ? diacritic.base : ch;
      const glyph = PIXEL_FONT_4X5[baseCh] ?? PIXEL_FONT_4X5[" "]!;
      total += (glyph[0]?.length ?? 2) + (i < upper.length - 1 ? spacing : 0);
    }
    return total;
  }

  public drawPixelText(
    text: string,
    x: number,
    y: number,
    color: ColorInput,
    shadowColor?: ColorInput,
    spacing = 1,
  ): void {
    let cursorX = Math.floor(x);
    const baseY = Math.floor(y);
    const upper = text.toUpperCase();
    for (let i = 0; i < upper.length; i++) {
      const ch = upper[i] ?? " ";
      const diacritic = DIACRITICS[ch];
      const baseCh = diacritic ? diacritic.base : ch;
      const glyph = PIXEL_FONT_4X5[baseCh] ?? PIXEL_FONT_4X5[" "]!;
      const gw = glyph[0]?.length ?? 2;

      if (shadowColor) {
        for (let gy = 0; gy < glyph.length; gy++) {
          const row = glyph[gy] ?? "";
          for (let gx = 0; gx < row.length; gx++) {
            if (row[gx] === "1") {
              this.set(cursorX + gx + 1, baseY + gy + 1, shadowColor);
            }
          }
        }
      }

      for (let gy = 0; gy < glyph.length; gy++) {
        const row = glyph[gy] ?? "";
        for (let gx = 0; gx < row.length; gx++) {
          if (row[gx] === "1") {
            this.set(cursorX + gx, baseY + gy, color);
          }
        }
      }

      if (diacritic) {
        for (const [mx, my] of diacritic.marks) {
          if (shadowColor) this.set(cursorX + mx + 1, baseY + my + 1, shadowColor);
          this.set(cursorX + mx, baseY + my, color);
        }
      }

      cursorX += gw + spacing;
    }
  }

  public drawKanjiText(
    text: string,
    x: number,
    y: number,
    color: ColorInput,
    shadowColor?: ColorInput,
    spacing = 4,
  ): void {
    let cursorX = Math.floor(x);
    const baseY = Math.floor(y);
    for (let i = 0; i < text.length; i++) {
      const ch = text[i] ?? "";
      const glyph = KANJI_11X11[ch];
      if (!glyph) {
        cursorX += 8;
        continue;
      }
      if (shadowColor) {
        for (let gy = 0; gy < glyph.length; gy++) {
          const row = glyph[gy] ?? "";
          for (let gx = 0; gx < row.length; gx++) {
            if (row[gx] === "1") this.set(cursorX + gx + 1, baseY + gy + 1, shadowColor);
          }
        }
      }
      for (let gy = 0; gy < glyph.length; gy++) {
        const row = glyph[gy] ?? "";
        for (let gx = 0; gx < row.length; gx++) {
          if (row[gx] === "1") this.set(cursorX + gx, baseY + gy, color);
        }
      }
      cursorX += 11 + spacing;
    }
  }

  public copyRegion(x: number, y: number, w: number, h: number): PixelBuffer {
    const out = new PixelBuffer(w, h);
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        out.set(px, py, this.get(x + px, y + py));
      }
    }
    return out;
  }

  /**
   * Paints intentional 2x2 / 3x2 weathered texture clusters instead of harsh 1px static noise.
   * Great for plaster walls, concrete lanes, and aged roofs.
   */
  public textureClusters(
    x: number,
    y: number,
    w: number,
    h: number,
    color: ColorInput,
    probability: number,
    seed = 42,
    maxW = 3,
    maxH = 2,
  ): void {
    const rgba = parseColor(color);
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    for (let py = 0; py < h; py += 2) {
      for (let px = 0; px < w; px += 3) {
        const r = seededHash(px, py, seed);
        if (r < probability) {
          const cw = r < probability * 0.5 ? Math.min(maxW, w - px) : Math.min(2, w - px);
          const ch = r < probability * 0.35 ? Math.min(maxH, h - py) : 1;
          for (let dy = 0; dy < ch; dy++) {
            for (let dx = 0; dx < cw; dx++) {
              this.set(x0 + px + dx, y0 + py + dy, rgba);
            }
          }
        }
      }
    }
  }

  public fillRegion(
    x: number,
    y: number,
    w: number,
    h: number,
    fn: (lx: number, ly: number) => ColorInput | null,
  ): void {
    for (let ly = 0; ly < h; ly++) {
      for (let lx = 0; lx < w; lx++) {
        const c = fn(lx, ly);
        if (c !== null) {
          this.set(x + lx, y + ly, c);
        }
      }
    }
  }
}
