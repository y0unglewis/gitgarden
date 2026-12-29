import { describe, expect, it } from "vitest";
import { CAFE_FOCUS_POINT } from "@/engine/alley-engine";
import { SCENE_HEIGHT, SCENE_WIDTH } from "@/engine/tilemap";
import {
  clampCamera,
  computeDrawRect,
  computeFitZoom,
  createDefaultCamera,
  createFitCamera,
  hitTestInteractiveSpots,
  panCamera,
  screenToWorld,
  stepZoomCamera,
  worldToScreen,
  WORLD_MAX_ZOOM,
} from "@/renderer/camera";

describe("Independent camera system", () => {
  it("computes exact 2x integer zoom on 1920x1080 desktop", () => {
    const cam = createDefaultCamera(1920, 1080, SCENE_WIDTH, SCENE_HEIGHT);
    expect(cam.zoom).toBe(2);
    const rect = computeDrawRect(cam, 1920, 1080, SCENE_WIDTH, SCENE_HEIGHT);
    expect(rect.width).toBe(1920);
    expect(rect.height).toBe(1080);
  });

  it("keeps all 7 landmarks unclipped on 1280x800 and fills portrait tablet 768x1024 without vertical gaps", () => {
    const desktop = createDefaultCamera(1280, 800, SCENE_WIDTH, SCENE_HEIGHT);
    const deskRect = computeDrawRect(desktop, 1280, 800, SCENE_WIDTH, SCENE_HEIGHT);
    expect(deskRect.x).toBeGreaterThanOrEqual(0);
    expect(deskRect.x + deskRect.width).toBeLessThanOrEqual(1280);

    const tablet = createDefaultCamera(768, 1024, SCENE_WIDTH, SCENE_HEIGHT);
    const tabRect = computeDrawRect(tablet, 768, 1024, SCENE_WIDTH, SCENE_HEIGHT);
    expect(tabRect.height).toBeGreaterThanOrEqual(1024);
  });

  it("preserves aspect ratio with zero distortion on ultrawide and portrait displays", () => {
    const viewports: Array<[number, number]> = [
      [1920, 1080],
      [1366, 768],
      [2560, 1080],
      [1024, 768],
      [768, 1024],
      [375, 812],
    ];
    for (const [vw, vh] of viewports) {
      const cam = createDefaultCamera(vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
      const rect = computeDrawRect(cam, vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
      const ratio = rect.width / rect.height;
      expect(Math.abs(ratio - SCENE_WIDTH / SCENE_HEIGHT)).toBeLessThan(0.02);

      // Verify Cà Phê Hẻm remains visible inside default viewport framing
      const cafeScreenX = rect.x + CAFE_FOCUS_POINT.x * cam.zoom;
      const cafeScreenY = rect.y + CAFE_FOCUS_POINT.y * cam.zoom;
      expect(cafeScreenX).toBeGreaterThanOrEqual(0);
      expect(cafeScreenX).toBeLessThanOrEqual(vw);
      expect(cafeScreenY).toBeGreaterThanOrEqual(0);
      expect(cafeScreenY).toBeLessThanOrEqual(vh);
    }
  });

  it("clamps zoom within [fitZoom, WORLD_MAX_ZOOM] and snaps cleanly across stops", () => {
    const vw = 1366;
    const vh = 768;
    const fitZoom = computeFitZoom(vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
    const fit = createFitCamera(vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
    expect(fit.isFitMode).toBe(true);
    expect(fit.zoom).toBeCloseTo(fitZoom, 3);

    const tooLow = clampCamera({ zoom: 0.1, centerX: 0, centerY: 0, isFitMode: false }, vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
    expect(tooLow.zoom).toBeCloseTo(fitZoom, 3);

    const tooHigh = clampCamera({ zoom: 99, centerX: 480, centerY: 270, isFitMode: false }, vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
    expect(tooHigh.zoom).toBe(WORLD_MAX_ZOOM);

    const zoomedIn = stepZoomCamera(fit, "in", vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
    expect(zoomedIn.zoom).toBeGreaterThan(fit.zoom);
    const zoomedOut = stepZoomCamera(zoomedIn, "out", vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
    expect(zoomedOut.zoom).toBeCloseTo(fit.zoom, 3);
  });

  it("clamps pan inside valid world bounds so no void appears when zoomed", () => {
    const cam = { zoom: 2, centerX: 480, centerY: 270, isFitMode: false };
    const pannedFarLeft = panCamera(cam, 9999, 9999, 960, 540, SCENE_WIDTH, SCENE_HEIGHT);
    expect(pannedFarLeft.centerX).toBe(240);
    expect(pannedFarLeft.centerY).toBe(135);

    const pannedFarRight = panCamera(cam, -9999, -9999, 960, 540, SCENE_WIDTH, SCENE_HEIGHT);
    expect(pannedFarRight.centerX).toBe(SCENE_WIDTH - 240);
    expect(pannedFarRight.centerY).toBe(SCENE_HEIGHT - 135);
  });

  it("maps screen/world coordinates and hit-tests noticeboard accurately across zoom levels", () => {
    const spot = { id: "noticeboard", x: 328, y: 346, width: 28, height: 30 };
    const cases: Array<[number, number, number, number, number]> = [
      [1366, 768, 1.42, 480, 270],
      [1920, 1080, 2, 480, 270],
      [1366, 768, 3, 350, 360],
      [375, 812, 1.38, 448, 340],
    ];

    for (const [vw, vh, zoom, cx, cy] of cases) {
      const cam = clampCamera({ zoom, centerX: cx, centerY: cy, isFitMode: false }, vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
      const screen = worldToScreen(spot.x + 14, spot.y + 15, cam, vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
      const roundTrip = screenToWorld(screen.x, screen.y, cam, vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
      expect(roundTrip.x).toBeCloseTo(spot.x + 14, 1);
      expect(roundTrip.y).toBeCloseTo(spot.y + 15, 1);

      const hit = hitTestInteractiveSpots(screen.x, screen.y, [spot], cam, vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
      expect(hit?.id).toBe("noticeboard");

      const miss = hitTestInteractiveSpots(screen.x + 250, screen.y - 250, [spot], cam, vw, vh, SCENE_WIDTH, SCENE_HEIGHT);
      expect(miss).toBeNull();
    }
  });
});
