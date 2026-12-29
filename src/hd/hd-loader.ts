import { HD_ASSET_SHEETS, type HdSheetId } from "./hd-registry";

export interface LoadedHdAtlas {
  sheets: Partial<Record<HdSheetId, CanvasImageSource>>;
  missing: Set<HdSheetId>;
  status: "ready" | "error";
}

const LOAD_PRIORITY_ORDER: readonly HdSheetId[] = [
  "hdCafeArch",
  "hdSkyline",
  "hdGroundFg",
  "hdProps",
  "hdCharacters",
  "hdLeftArch",
  "hdRightArch",
  "hdWardrobe",
];

/**
 * Decodes and caches the 8 modular HD sprite sheets in cafe-first priority order
 * with async decode settling, deduplicated in-flight promises, explicit ready/error
 * state, and retry support.
 */
export class HdAssetLoader {
  private readonly cache = new Map<HdSheetId, HTMLImageElement>();
  private readonly failed = new Set<HdSheetId>();
  private readonly inflight = new Map<HdSheetId, Promise<void>>();
  private retryAttempt = 0;

  public async loadAll(): Promise<LoadedHdAtlas> {
    const known = Object.keys(HD_ASSET_SHEETS) as HdSheetId[];
    const prioritized = LOAD_PRIORITY_ORDER.filter((id) => known.includes(id));
    for (const id of known) {
      if (!prioritized.includes(id)) prioritized.push(id);
    }
    await Promise.all(prioritized.map((id) => this.loadSheet(id)));
    return this.getAtlas();
  }

  public async retryFailed(): Promise<LoadedHdAtlas> {
    const toRetry = Array.from(this.failed);
    if (toRetry.length === 0) {
      return this.loadAll();
    }
    this.retryAttempt += 1;
    this.failed.clear();
    await Promise.all(toRetry.map((id) => this.loadSheet(id, this.retryAttempt)));
    return this.getAtlas();
  }

  public getAtlas(): LoadedHdAtlas {
    const sheets: Partial<Record<HdSheetId, CanvasImageSource>> = {};
    for (const [id, img] of this.cache.entries()) {
      sheets[id] = img;
    }
    const missing = new Set(this.failed);
    return {
      sheets,
      missing,
      status: missing.size === 0 ? "ready" : "error",
    };
  }

  private loadSheet(id: HdSheetId, retryToken = 0): Promise<void> {
    if (this.cache.has(id) || (retryToken === 0 && this.failed.has(id))) {
      return Promise.resolve();
    }
    const existing = this.inflight.get(id);
    if (existing) {
      return existing;
    }

    const meta = HD_ASSET_SHEETS[id];
    const url = retryToken > 0 ? `${meta.url}?retry=${retryToken}` : meta.url;
    const promise = new Promise<void>((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const settle = () => {
          this.cache.set(id, img);
          this.failed.delete(id);
          this.inflight.delete(id);
          resolve();
        };
        if (typeof img.decode === "function") {
          void img.decode().catch(() => undefined).then(settle);
        } else {
          settle();
        }
      };
      img.onerror = () => {
        this.failed.add(id);
        this.inflight.delete(id);
        resolve();
      };
      img.src = url;
    });

    this.inflight.set(id, promise);
    return promise;
  }
}
