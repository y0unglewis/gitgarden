import { describe, expect, it, vi } from "vitest";
import { DEMO_FIXTURE_MAP } from "@/domain/activity/fixtures";
import { buildAlleyScene } from "@/engine/alley-engine";
import { createInitialSimulation, projectSimulationEntities } from "@/engine/simulation/simulation-engine";
import { renderAlleyScene, WorldRenderCache } from "@/renderer/canvas-renderer";

function createMockCtx() {
  const ops: string[] = [];
  const drawnSources: unknown[] = [];
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: "#000000",
    strokeStyle: "#000000",
    lineWidth: 1,
    globalCompositeOperation: "source-over",
    clearRect: vi.fn(() => ops.push("clearRect")),
    fillRect: vi.fn(() => ops.push("fillRect")),
    strokeRect: vi.fn(() => ops.push("strokeRect")),
    drawImage: vi.fn((src: unknown) => {
      ops.push("drawImage");
      drawnSources.push(src);
    }),
    save: vi.fn(() => ops.push("save")),
    restore: vi.fn(() => ops.push("restore")),
    translate: vi.fn(),
    scale: vi.fn(),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops, drawnSources };
}

function createFakeAtlas() {
  const sheets = {
    ground: { tag: "ground" } as unknown as CanvasImageSource,
    architecture: { tag: "architecture" } as unknown as CanvasImageSource,
    cafeProps: { tag: "cafeProps" } as unknown as CanvasImageSource,
    vehicles: { tag: "vehicles" } as unknown as CanvasImageSource,
    characters: { tag: "characters" } as unknown as CanvasImageSource,
    details: { tag: "details" } as unknown as CanvasImageSource,
    neighborhoodBuildings: { tag: "neighborhoodBuildings" } as unknown as CanvasImageSource,
    neighborhoodProps: { tag: "neighborhoodProps" } as unknown as CanvasImageSource,
    personalLandmarks: { tag: "personalLandmarks" } as unknown as CanvasImageSource,
    livingActors: { tag: "livingActors" } as unknown as CanvasImageSource,
    animals: { tag: "animals" } as unknown as CanvasImageSource,
  };
  return { sheets, missing: new Set<never>(), status: "ready" as const };
}

describe("Canvas renderer safety, NPC rendering & layer caching", () => {
  it("disables image smoothing and handles missing sprite sheets safely", () => {
    const { ctx } = createMockCtx();
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["medium-activity"], { lightingMode: "day" });
    const missingKeys: string[] = [];

    const stats = renderAlleyScene(
      ctx,
      scene,
      { sheets: {}, missing: new Set(["ground", "architecture"]), status: "error" },
      { onMissingAsset: (k) => missingKeys.push(k) },
    );

    expect(ctx.imageSmoothingEnabled).toBe(false);
    expect(stats.missingAssets.length).toBeGreaterThan(0);
    expect(missingKeys.length).toBe(stats.missingAssets.length);
  });

  it("actually draws living NPCs and animals from dynamicEntities (kills M2)", () => {
    const { ctx, drawnSources } = createMockCtx();
    const atlas = createFakeAtlas();
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["high-activity"], { lightingMode: "day" });
    const sim = createInitialSimulation(scene);
    const dynamicEntities = projectSimulationEntities(sim);

    const npcCount = dynamicEntities.filter((e) => e.category === "character").length;
    expect(npcCount).toBeGreaterThanOrEqual(5);

    renderAlleyScene(ctx, scene, atlas, { dynamicEntities });

    const livingDraws = drawnSources.filter((s) => s === atlas.sheets.livingActors).length;
    const animalDraws = drawnSources.filter((s) => s === atlas.sheets.animals).length;
    expect(livingDraws).toBeGreaterThanOrEqual(npcCount);
    expect(animalDraws).toBeGreaterThanOrEqual(5);
  });

  it("caches static layer in WorldRenderCache while redrawing dynamic NPCs every frame", () => {
    const staticMock = createMockCtx();
    const frameMock = createMockCtx();
    let createCount = 0;
    const origDocument = globalThis.document;
    globalThis.document = {
      createElement: () => {
        createCount++;
        const mock = createCount === 1 ? staticMock : frameMock;
        return { width: 0, height: 0, getContext: () => mock.ctx };
      },
    } as unknown as Document;

    try {
      const atlas = createFakeAtlas();
      const scene = buildAlleyScene(DEMO_FIXTURE_MAP["high-activity"], { lightingMode: "day" });
      const dynamicEntities = projectSimulationEntities(createInitialSimulation(scene));
      const cache = new WorldRenderCache();

      cache.renderFrame(scene, atlas, 0, false, dynamicEntities);
      const staticDrawsAfterFrame1 = staticMock.ops.length;
      const npcDrawsFrame1 = frameMock.drawnSources.filter((s) => s === atlas.sheets.livingActors).length;
      expect(npcDrawsFrame1).toBeGreaterThanOrEqual(5);

      cache.renderFrame(scene, atlas, 200, false, dynamicEntities);
      expect(staticMock.ops.length).toBe(staticDrawsAfterFrame1);
      const npcDrawsFrame2 = frameMock.drawnSources.filter((s) => s === atlas.sheets.livingActors).length;
      expect(npcDrawsFrame2).toBe(npcDrawsFrame1 * 2);
    } finally {
      globalThis.document = origDocument;
    }
  });

  it("renders distinct lighting passes between Day and Night modes", () => {
    const dayMock = createMockCtx();
    const nightMock = createMockCtx();
    const atlas = createFakeAtlas();

    renderAlleyScene(
      dayMock.ctx,
      buildAlleyScene(DEMO_FIXTURE_MAP["medium-activity"], { lightingMode: "day" }),
      atlas,
    );
    renderAlleyScene(
      nightMock.ctx,
      buildAlleyScene(DEMO_FIXTURE_MAP["medium-activity"], { lightingMode: "night" }),
      atlas,
    );

    expect(nightMock.ops.length).toBeGreaterThan(dayMock.ops.length);
    expect(nightMock.ctx.fillRect).toHaveBeenCalled();
  });
});
