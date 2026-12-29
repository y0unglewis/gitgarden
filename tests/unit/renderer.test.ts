import { describe, expect, it, vi } from "vitest";
import { DEMO_FIXTURE_MAP } from "@/domain/activity/fixtures";
import { buildAlleyScene } from "@/engine/alley-engine";
import { renderAlleyScene } from "@/renderer/canvas-renderer";

function createMockCtx() {
  const ops: string[] = [];
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: "#000000",
    strokeStyle: "#000000",
    lineWidth: 1,
    globalCompositeOperation: "source-over",
    clearRect: vi.fn(() => ops.push("clearRect")),
    fillRect: vi.fn(() => ops.push("fillRect")),
    strokeRect: vi.fn(() => ops.push("strokeRect")),
    drawImage: vi.fn(() => ops.push("drawImage")),
    save: vi.fn(() => ops.push("save")),
    restore: vi.fn(() => ops.push("restore")),
    translate: vi.fn(),
    scale: vi.fn(),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops };
}

describe("Canvas renderer safety & pixel invariants", () => {
  it("disables image smoothing and handles missing sprite sheets safely", () => {
    const { ctx } = createMockCtx();
    const scene = buildAlleyScene(DEMO_FIXTURE_MAP["medium-activity"], { lightingMode: "day" });
    const missingKeys: string[] = [];

    const stats = renderAlleyScene(
      ctx,
      scene,
      { sheets: {}, missing: new Set(["ground", "architecture"]) },
      { onMissingAsset: (k) => missingKeys.push(k) },
    );

    expect(ctx.imageSmoothingEnabled).toBe(false);
    expect(stats.missingAssets.length).toBeGreaterThan(0);
    expect(missingKeys.length).toBe(stats.missingAssets.length);
  });

  it("renders distinct lighting passes between Day and Night modes", () => {
    const dayMock = createMockCtx();
    const nightMock = createMockCtx();
    const fakeImg = {} as CanvasImageSource;
    const atlas = {
      sheets: {
        ground: fakeImg,
        architecture: fakeImg,
        cafeProps: fakeImg,
        vehicles: fakeImg,
        characters: fakeImg,
        details: fakeImg,
        neighborhoodBuildings: fakeImg,
        neighborhoodProps: fakeImg,
        personalLandmarks: fakeImg,
        livingActors: fakeImg,
        animals: fakeImg,
      },
      missing: new Set<never>(),
    };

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
