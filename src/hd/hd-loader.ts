import { HD_ASSET_SHEETS, type HdSheetId } from "./hd-registry";

export interface LoadedHdAtlas {
  sheets: Partial<Record<HdSheetId, CanvasImageSource>>;
  missing: Set<HdSheetId>;
  status: "ready" | "error";
}

/**
 * Decodes and caches the 5 modular HD sprite sheets with explicit ready/error state
 * and retry support.
 */
export class HdAssetLoader {
  private readonly cache = new Map<HdSheetId, HTMLImageElement>();
  private readonly failed = new Set<HdSheetId>();
  private readonly inflight = new Map<HdSheetId, Promise<void>>();
  private retryAttempt = 0;

  public async loadAll(): Promise<LoadedHdAtlas> {
    const ids = Object.keys(HD_ASSET_SHEETS) as HdSheetId[];
    await Promise.all(ids.map((id) => this.loadSheet(id)));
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
        this.cache.set(id, img);
        this.failed.delete(id);
        this.inflight.delete(id);
        resolve();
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
