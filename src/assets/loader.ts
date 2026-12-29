import { ASSET_SHEETS } from "./registry";
import type { SheetId } from "./types";

export interface LoadedAssetAtlas {
  sheets: Partial<Record<SheetId, CanvasImageSource>>;
  missing: Set<SheetId>;
}

/**
 * Browser sprite-sheet loader that caches decoded images across scene updates
 * and tracks missing sheets safely without crashing rendering.
 */
export class AssetLoader {
  private readonly cache = new Map<SheetId, HTMLImageElement>();
  private readonly failed = new Set<SheetId>();
  private readonly inflight = new Map<SheetId, Promise<void>>();

  public async loadAll(): Promise<LoadedAssetAtlas> {
    const ids = Object.keys(ASSET_SHEETS) as SheetId[];
    await Promise.all(ids.map((id) => this.loadSheet(id)));
    return this.getAtlas();
  }

  public getAtlas(): LoadedAssetAtlas {
    const sheets: Partial<Record<SheetId, CanvasImageSource>> = {};
    for (const [id, img] of this.cache.entries()) {
      sheets[id] = img;
    }
    return {
      sheets,
      missing: new Set(this.failed),
    };
  }

  private loadSheet(id: SheetId): Promise<void> {
    if (this.cache.has(id) || this.failed.has(id)) {
      return Promise.resolve();
    }
    const existing = this.inflight.get(id);
    if (existing) {
      return existing;
    }

    const meta = ASSET_SHEETS[id];
    const promise = new Promise<void>((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        this.cache.set(id, img);
        this.inflight.delete(id);
        resolve();
      };
      img.onerror = () => {
        this.failed.add(id);
        this.inflight.delete(id);
        resolve();
      };
      img.src = meta.url;
    });

    this.inflight.set(id, promise);
    return promise;
  }
}
