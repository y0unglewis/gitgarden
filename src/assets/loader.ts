import { ASSET_SHEETS } from "./registry";
import type { SheetId } from "./types";

export interface LoadedAssetAtlas {
  sheets: Partial<Record<SheetId, CanvasImageSource>>;
  missing: Set<SheetId>;
  status?: "ready" | "error";
}

/**
 * Browser sprite-sheet loader that caches decoded images across scene updates,
 * reports explicit ready/error state, and supports retrying failed sheets.
 */
export class AssetLoader {
  private readonly cache = new Map<SheetId, HTMLImageElement>();
  private readonly failed = new Set<SheetId>();
  private readonly inflight = new Map<SheetId, Promise<void>>();
  private retryAttempt = 0;

  public async loadAll(): Promise<LoadedAssetAtlas> {
    const ids = Object.keys(ASSET_SHEETS) as SheetId[];
    await Promise.all(ids.map((id) => this.loadSheet(id)));
    return this.getAtlas();
  }

  public async retryFailed(): Promise<LoadedAssetAtlas> {
    const toRetry = Array.from(this.failed);
    if (toRetry.length === 0) {
      return this.loadAll();
    }
    this.retryAttempt += 1;
    this.failed.clear();
    await Promise.all(toRetry.map((id) => this.loadSheet(id, this.retryAttempt)));
    return this.getAtlas();
  }

  public getAtlas(): LoadedAssetAtlas {
    const sheets: Partial<Record<SheetId, CanvasImageSource>> = {};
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

  private loadSheet(id: SheetId, retryToken = 0): Promise<void> {
    if (this.cache.has(id) || (retryToken === 0 && this.failed.has(id))) {
      return Promise.resolve();
    }
    const existing = this.inflight.get(id);
    if (existing) {
      return existing;
    }

    const meta = ASSET_SHEETS[id];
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
