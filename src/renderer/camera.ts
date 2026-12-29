/**
 * Independent, pure camera system for the expanded 960x540 GitHem world.
 * Zero DOM/React dependencies — deterministic and unit-testable.
 */
export interface CameraState {
  zoom: number;
  centerX: number;
  centerY: number;
  isFitMode: boolean;
}

export interface DrawRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const WORLD_MAX_ZOOM = 4;
export const DEFAULT_CAFE_FOCUS_X = 448;
export const DEFAULT_CAFE_FOCUS_Y = 340;

const ZOOM_STOPS = [1, 1.5, 2, 3, 4] as const;

export function computeFitZoom(
  viewportW: number,
  viewportH: number,
  worldW: number,
  worldH: number,
): number {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  return Math.min(safeW / worldW, safeH / worldH);
}

/**
 * Returns a full-world fit camera centered on the entire neighborhood.
 */
export function createFitCamera(
  viewportW: number,
  viewportH: number,
  worldW: number,
  worldH: number,
): CameraState {
  return clampCamera(
    {
      zoom: computeFitZoom(viewportW, viewportH, worldW, worldH),
      centerX: worldW / 2,
      centerY: worldH / 2,
      isFitMode: true,
    },
    viewportW,
    viewportH,
    worldW,
    worldH,
  );
}

/**
 * Creates the intentional default camera framing keeping Cà Phê Hẻm visible
 * and filling the viewport richly without distorting pixel aspect ratio.
 */
export function createDefaultCamera(
  viewportW: number,
  viewportH: number,
  worldW: number,
  worldH: number,
): CameraState {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const aspect = safeW / safeH;
  const fitZoom = computeFitZoom(safeW, safeH, worldW, worldH);
  const heightFillZoom = safeH / worldH;

  let targetZoom = fitZoom;

  if (worldW > 1440) {
    // Panoramic HD neighborhood (2688x810): fill viewport height comfortably centered on Cà Phê Hẻm
    targetZoom = Math.min(aspect >= 1.3 ? 1.35 : WORLD_MAX_ZOOM, Math.max(fitZoom, heightFillZoom));
    return clampCamera(
      {
        zoom: targetZoom,
        centerX: 1020,
        centerY: worldH / 2,
        isFitMode: Math.abs(targetZoom - fitZoom) < 0.005,
      },
      safeW,
      safeH,
      worldW,
      worldH,
    );
  }

  if (aspect >= 1.3) {
    // Landscape desktop, laptop, ultrawide, and tablet landscape:
    // Keep all 7 landmarks unclipped (exact 2x integer zoom on 1920x1080)
    const exactInt = Math.floor(heightFillZoom);
    if (Math.abs(exactInt * worldW - safeW) <= 4 && Math.abs(exactInt * worldH - safeH) <= 4) {
      targetZoom = exactInt;
    } else {
      targetZoom = fitZoom;
    }
    return clampCamera(
      {
        zoom: targetZoom,
        centerX: worldW / 2,
        centerY: worldH / 2,
        isFitMode: Math.abs(targetZoom - fitZoom) < 0.005,
      },
      safeW,
      safeH,
      worldW,
      worldH,
    );
  }

  // Portrait tablet & mobile (e.g. 768x1024, 375x812):
  // Fill full viewport height cleanly with zero vertical gaps, centered on Cà Phê Hẻm
  targetZoom = Math.min(WORLD_MAX_ZOOM, Math.max(fitZoom, heightFillZoom));

  return clampCamera(
    {
      zoom: targetZoom,
      centerX: worldW > 960 ? worldW / 2 : DEFAULT_CAFE_FOCUS_X,
      centerY: worldH / 2,
      isFitMode: Math.abs(targetZoom - fitZoom) < 0.005,
    },
    safeW,
    safeH,
    worldW,
    worldH,
  );
}

/**
 * Clamps zoom to [fitZoom, WORLD_MAX_ZOOM] and prevents panning into empty space outside world bounds.
 */
export function clampCamera(
  camera: CameraState,
  viewportW: number,
  viewportH: number,
  worldW: number,
  worldH: number,
): CameraState {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const fitZoom = computeFitZoom(safeW, safeH, worldW, worldH);
  const zoom = Math.max(fitZoom, Math.min(WORLD_MAX_ZOOM, camera.zoom));

  const visibleWorldW = safeW / zoom;
  const visibleWorldH = safeH / zoom;

  let centerX = camera.centerX;
  let centerY = camera.centerY;

  if (visibleWorldW >= worldW) {
    centerX = worldW / 2;
  } else {
    const halfW = visibleWorldW / 2;
    centerX = Math.max(halfW, Math.min(worldW - halfW, centerX));
  }

  if (visibleWorldH >= worldH) {
    centerY = worldH / 2;
  } else {
    const halfH = visibleWorldH / 2;
    centerY = Math.max(halfH, Math.min(worldH - halfH, centerY));
  }

  return {
    zoom,
    centerX,
    centerY,
    isFitMode: Math.abs(zoom - fitZoom) < 0.005,
  };
}

export function panCamera(
  camera: CameraState,
  deltaScreenX: number,
  deltaScreenY: number,
  viewportW: number,
  viewportH: number,
  worldW: number,
  worldH: number,
): CameraState {
  const zoom = Math.max(0.1, camera.zoom);
  return clampCamera(
    {
      ...camera,
      centerX: camera.centerX - deltaScreenX / zoom,
      centerY: camera.centerY - deltaScreenY / zoom,
    },
    viewportW,
    viewportH,
    worldW,
    worldH,
  );
}

/**
 * Steps cleanly across crisp zoom stops (preferring integer levels: 1x, 2x, 3x, 4x).
 */
export function stepZoomCamera(
  camera: CameraState,
  direction: "in" | "out",
  viewportW: number,
  viewportH: number,
  worldW: number,
  worldH: number,
): CameraState {
  const fitZoom = computeFitZoom(viewportW, viewportH, worldW, worldH);
  const stops = Array.from(
    new Set([Number(fitZoom.toFixed(4)), ...ZOOM_STOPS.filter((s) => s >= fitZoom - 0.001)]),
  ).sort((a, b) => a - b);

  let nextZoom = camera.zoom;
  if (direction === "in") {
    nextZoom = stops.find((s) => s > camera.zoom + 0.04) ?? WORLD_MAX_ZOOM;
  } else {
    const lower = stops.filter((s) => s < camera.zoom - 0.04);
    nextZoom = lower.length > 0 ? lower[lower.length - 1]! : fitZoom;
  }

  return clampCamera(
    {
      ...camera,
      zoom: nextZoom,
      isFitMode: Math.abs(nextZoom - fitZoom) < 0.005,
    },
    viewportW,
    viewportH,
    worldW,
    worldH,
  );
}

export function setZoomCamera(
  camera: CameraState,
  targetZoom: number,
  viewportW: number,
  viewportH: number,
  worldW: number,
  worldH: number,
): CameraState {
  const fitZoom = computeFitZoom(viewportW, viewportH, worldW, worldH);
  return clampCamera(
    {
      ...camera,
      zoom: targetZoom,
      isFitMode: Math.abs(targetZoom - fitZoom) < 0.005,
    },
    viewportW,
    viewportH,
    worldW,
    worldH,
  );
}

export function canPanCamera(
  camera: CameraState,
  viewportW: number,
  viewportH: number,
  worldW: number,
  worldH: number,
): boolean {
  return (
    viewportW / camera.zoom < worldW - 0.5 ||
    viewportH / camera.zoom < worldH - 0.5
  );
}

/**
 * Computes the destination rectangle on the viewport canvas in CSS pixels,
 * preserving the exact 960x540 aspect ratio (zero distortion!).
 */
export function computeDrawRect(
  camera: CameraState,
  viewportW: number,
  viewportH: number,
  worldW: number,
  worldH: number,
): DrawRect {
  const width = Math.round(worldW * camera.zoom);
  const height = Math.round(worldH * camera.zoom);
  const x = Math.round(viewportW / 2 - camera.centerX * camera.zoom);
  const y = Math.round(viewportH / 2 - camera.centerY * camera.zoom);
  return { x, y, width, height };
}

export function screenToWorld(
  screenX: number,
  screenY: number,
  camera: CameraState,
  viewportW: number,
  viewportH: number,
  worldW: number,
  worldH: number,
): { x: number; y: number } {
  const rect = computeDrawRect(camera, viewportW, viewportH, worldW, worldH);
  return {
    x: (screenX - rect.x) / camera.zoom,
    y: (screenY - rect.y) / camera.zoom,
  };
}

export function worldToScreen(
  worldX: number,
  worldY: number,
  camera: CameraState,
  viewportW: number,
  viewportH: number,
  worldW: number,
  worldH: number,
): { x: number; y: number } {
  const rect = computeDrawRect(camera, viewportW, viewportH, worldW, worldH);
  return {
    x: rect.x + worldX * camera.zoom,
    y: rect.y + worldY * camera.zoom,
  };
}

export interface HitBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Hit-tests world-space interactive objects accurately across any camera zoom or pan state.
 */
export function hitTestInteractiveSpots<T extends HitBox>(
  screenX: number,
  screenY: number,
  spots: readonly T[],
  camera: CameraState,
  viewportW: number,
  viewportH: number,
  worldW: number,
  worldH: number,
  paddingWorldPx = 4,
): T | null {
  const pt = screenToWorld(screenX, screenY, camera, viewportW, viewportH, worldW, worldH);
  for (let i = spots.length - 1; i >= 0; i--) {
    const spot = spots[i]!;
    if (
      pt.x >= spot.x - paddingWorldPx &&
      pt.x <= spot.x + spot.width + paddingWorldPx &&
      pt.y >= spot.y - paddingWorldPx &&
      pt.y <= spot.y + spot.height + paddingWorldPx
    ) {
      return spot;
    }
  }
  return null;
}
