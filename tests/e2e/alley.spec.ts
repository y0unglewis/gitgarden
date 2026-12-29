import { expect, test, type Page } from "@playwright/test";

async function waitForCanvasReady(page: Page): Promise<void> {
  const canvas = page.getByTestId("alley-canvas");
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function readCanvasStats(page: Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="alley-canvas"]') as HTMLCanvasElement;
    const ctx = canvas.getContext("2d")!;
    const stepX = Math.max(1, Math.floor(canvas.width / 160));
    const stepY = Math.max(1, Math.floor(canvas.height / 90));
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const unique = new Set<number>();
    let lumSum = 0;
    let count = 0;
    let hash = 2166136261;

    for (let y = 0; y < canvas.height; y += stepY) {
      for (let x = 0; x < canvas.width; x += stepX) {
        const i = (y * canvas.width + x) * 4;
        const r = data[i] ?? 0;
        const g = data[i + 1] ?? 0;
        const b = data[i + 2] ?? 0;
        if (unique.size < 400) unique.add((r << 16) | (g << 8) | b);
        lumSum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
        hash ^= r ^ (g << 1) ^ (b << 2);
        hash = Math.imul(hash, 16777619);
        count++;
      }
    }

    return {
      worldWidth: Number(canvas.getAttribute("data-world-width")),
      worldHeight: Number(canvas.getAttribute("data-world-height")),
      uniqueSample: unique.size,
      avgLuminance: lumSum / Math.max(1, count),
      pixelHash: hash >>> 0,
      zoom: Number(canvas.getAttribute("data-zoom")),
      centerX: Number(canvas.getAttribute("data-center-x")),
      centerY: Number(canvas.getAttribute("data-center-y")),
      room17Lit: canvas.getAttribute("data-room17-lit"),
      lighting: canvas.getAttribute("data-lighting"),
      simElapsed: Number(canvas.getAttribute("data-sim-elapsed") ?? "0"),
    };
  });
}

async function sampleWorldBandHash(page: Page, wy0: number, wy1: number, wx0 = 0, wx1 = 960): Promise<number[]> {
  return page.evaluate(
    ({ x0, y0, x1, y1 }) => {
      const canvas = document.querySelector('[data-testid="alley-canvas"]') as HTMLCanvasElement;
      const ctx = canvas.getContext("2d")!;
      const rect = canvas.getBoundingClientRect();
      const dpr = canvas.width / Math.max(1, rect.width);
      const zoom = Number(canvas.getAttribute("data-zoom"));
      const cx = Number(canvas.getAttribute("data-center-x"));
      const cy = Number(canvas.getAttribute("data-center-y"));
      const drawX = rect.width / 2 - cx * zoom;
      const drawY = rect.height / 2 - cy * zoom;

      const sx = Math.max(0, Math.floor((drawX + x0 * zoom) * dpr));
      const sy = Math.max(0, Math.floor((drawY + y0 * zoom) * dpr));
      const sw = Math.max(1, Math.min(canvas.width - sx, Math.ceil((x1 - x0) * zoom * dpr)));
      const sh = Math.max(1, Math.min(canvas.height - sy, Math.ceil((y1 - y0) * zoom * dpr)));
      const img = ctx.getImageData(sx, sy, sw, sh).data;
      const sample: number[] = [];
      const stride = Math.max(1, Math.floor(img.length / 4 / 1200));
      for (let i = 0; i < img.length; i += stride * 4) {
        sample.push(img[i] ?? 0, img[i + 1] ?? 0, img[i + 2] ?? 0);
      }
      return sample;
    },
    { x0: wx0, y0: wy0, x1: wx1, y1: wy1 },
  );
}

function countDifferentSamples(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let diff = 0;
  for (let i = 0; i < len; i += 3) {
    if (
      Math.abs((a[i] ?? 0) - (b[i] ?? 0)) > 6 ||
      Math.abs((a[i + 1] ?? 0) - (b[i + 1] ?? 0)) > 6 ||
      Math.abs((a[i + 2] ?? 0) - (b[i + 2] ?? 0)) > 6
    ) {
      diff++;
    }
  }
  return diff;
}

async function getNoticeboardScreenCenter(page: Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="alley-canvas"]') as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const zoom = Number(canvas.getAttribute("data-zoom"));
    const cx = Number(canvas.getAttribute("data-center-x"));
    const cy = Number(canvas.getAttribute("data-center-y"));
    const drawX = rect.width / 2 - cx * zoom;
    const drawY = rect.height / 2 - cy * zoom;
    return {
      x: rect.left + drawX + 342 * zoom,
      y: rect.top + drawY + 361 * zoom,
    };
  });
}

test.describe("GitHem Phase 1.4 - Local Time, Atmosphere & Final Regression Hardening", () => {
  test("renders official GitHem branding, removes manual lighting controls, shows local-time badge, and hides debug globals", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/?art=legacy&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);

    await expect(page).toHaveTitle(/GitHem/i);
    await expect(page.getByRole("heading", { name: "GitHem" })).toBeVisible();
    await expect(page.getByTestId("demo-data-badge")).toContainText("Demo Data");
    await expect(page.getByTestId("lighting-btn-day")).toHaveCount(0);
    await expect(page.getByTestId("lighting-btn-night")).toHaveCount(0);
    await expect(page.getByTestId("local-time-badge")).toContainText("12h · Day");

    const hasDebugGlobal = await page.evaluate(
      () => typeof (window as unknown as { __GITHEM_DEBUG__?: unknown }).__GITHEM_DEBUG__ !== "undefined",
    );
    expect(hasDebugGlobal).toBe(false);

    const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute("content");
    expect(viewportMeta ?? "").not.toMatch(/maximum-scale\s*=\s*1(\.0)?\b/i);

    await page.getByTestId("info-panel-btn").click();
    await expect(page.getByTestId("info-panel")).toBeVisible();
    await expect(page.getByTestId("hcmute-disclaimer")).toContainText("not affiliated");
    await expect(page.getByRole("link", { name: "GitGarden" })).toHaveAttribute(
      "href",
      "https://github.com/y0unglewis/gitgarden",
    );
    await page.getByTestId("info-close-btn").click();
    await expect(page.getByTestId("info-panel")).toBeHidden();

    expect(consoleErrors).toEqual([]);
  });

  test("applies automatic Dawn, Day, Dusk, and Night lighting from local time and timezone", async ({ page }) => {
    const cases: Array<{ time: string; tz: string; expectedLighting: string; expectedBadge: string; expectedRoom17: string }> = [
      { time: "2026-05-10T05:30:00Z", tz: "UTC", expectedLighting: "dawn", expectedBadge: "05h · Dawn", expectedRoom17: "false" },
      { time: "2026-05-10T12:00:00Z", tz: "UTC", expectedLighting: "day", expectedBadge: "12h · Day", expectedRoom17: "false" },
      { time: "2026-05-10T17:30:00Z", tz: "UTC", expectedLighting: "dusk", expectedBadge: "17h · Dusk", expectedRoom17: "true" },
      { time: "2026-05-10T21:00:00Z", tz: "UTC", expectedLighting: "night", expectedBadge: "21h · Night", expectedRoom17: "true" },
    ];

    for (const c of cases) {
      await page.goto(`/?art=legacy&freezeClock=1&fixture=high-activity&time=${encodeURIComponent(c.time)}&tz=${encodeURIComponent(c.tz)}`);
      await waitForCanvasReady(page);
      await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-lighting", c.expectedLighting);
      await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-room17-lit", c.expectedRoom17);
      await expect(page.getByTestId("local-time-badge")).toContainText(c.expectedBadge);
    }
  });

  test("persists custom timezone selection, resets to device timezone, and survives corrupted storage", async ({ page }) => {
    await page.goto("/?art=legacy&freezeClock=1&time=2026-05-10T12:00:00Z");
    await page.evaluate(() => {
      window.localStorage.setItem("githem:timezone", "__proto__");
    });
    await page.reload();
    await waitForCanvasReady(page);
    // Corrupted stored value falls back cleanly without throwing
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-timezone", /.+/);

    await page.getByTestId("info-panel-btn").click();
    await page.getByTestId("timezone-select").selectOption("Asia/Tokyo");
    await expect(page.getByTestId("local-time-badge")).toContainText("21h · Night");
    await expect(page.getByTestId("timezone-current-display")).toContainText("2026-05-10 · 21h · Night");

    // Reload without ?tz= override: persisted Asia/Tokyo remains active
    await page.reload();
    await waitForCanvasReady(page);
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-timezone", "Asia/Tokyo");
    await expect(page.getByTestId("local-time-badge")).toContainText("21h · Night");

    await page.getByTestId("info-panel-btn").click();
    await page.getByTestId("timezone-reset-btn").click();
    const storedAfterReset = await page.evaluate(() => window.localStorage.getItem("githem:timezone"));
    expect(storedAfterReset).toBeNull();
  });

  test("ignores invalid preview query params and prototype keys safely", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/?art=legacy&fixture=__proto__&focus=constructor&tz=toString&time=invalid");
    await waitForCanvasReady(page);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-fixture", "medium-activity");
    expect(consoleErrors).toEqual([]);
  });

  test("serves mutable sprite sheets without immutable Cache-Control header", async ({ request }) => {
    const res = await request.get("/assets/alley-v1/animals-sheet.png");
    expect(res.ok()).toBe(true);
    const cacheControl = res.headers()["cache-control"] ?? "";
    expect(cacheControl).not.toContain("immutable");
    expect(cacheControl).toContain("must-revalidate");
  });

  test("switches cleanly across all six demo activity scenarios", async ({ page }) => {
    await page.goto("/?art=legacy&freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);
    await page.getByTestId("toggle-fixtures-btn").click();

    const fixtureIds = [
      "no-activity",
      "low-activity",
      "medium-activity",
      "high-activity",
      "long-streak",
      "unavailable",
    ];
    for (const id of fixtureIds) {
      await page.getByTestId(`fixture-btn-${id}`).click();
      await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-fixture", id);
    }
  });

  test("live animation moves actual rendered canvas pixels over time (kills M1)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/?art=legacy&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);

    const t0 = await sampleWorldBandHash(page, 370, 515);
    const elapsed0 = (await readCanvasStats(page)).simElapsed;

    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const start = performance.now();
          const step = () => {
            if (performance.now() - start >= 700) resolve();
            else requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }),
    );

    const t1 = await sampleWorldBandHash(page, 370, 515);
    const elapsed1 = (await readCanvasStats(page)).simElapsed;
    expect(elapsed1).toBeGreaterThan(elapsed0);
    expect(countDifferentSamples(t0, t1)).toBeGreaterThan(5);
  });

  test("NPCs are visibly rendered in actual canvas pixels on Komorebi, Cafe, and HCMUTE (kills M2)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto("/?art=legacy&freezeClock=1&fixture=no-activity&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);
    const quietBench = await sampleWorldBandHash(page, 354, 386, 62, 82);
    const quietGate = await sampleWorldBandHash(page, 354, 398, 804, 856);

    await page.goto("/?art=legacy&freezeClock=1&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);
    const busyBench = await sampleWorldBandHash(page, 354, 386, 62, 82);
    const busyGate = await sampleWorldBandHash(page, 354, 398, 804, 856);

    expect(countDifferentSamples(quietBench, busyBench)).toBeGreaterThan(15);
    expect(countDifferentSamples(quietGate, busyGate)).toBeGreaterThan(15);
  });

  test("preserves live simulation elapsed time and camera across automatic Day-to-Night timezone switch", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/?art=legacy&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-lighting", "day");

    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const start = performance.now();
          const step = () => {
            if (performance.now() - start >= 450) resolve();
            else requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }),
    );

    const beforeNight = await readCanvasStats(page);
    expect(beforeNight.simElapsed).toBeGreaterThan(200);

    // Switching UTC (12:00 Day) -> Asia/Tokyo (21:00 Night) stays on calendar date 2026-05-10
    await page.getByTestId("info-panel-btn").click();
    await page.getByTestId("timezone-select").selectOption("Asia/Tokyo");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-lighting", "night");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const afterNight = await readCanvasStats(page);
    expect(afterNight.simElapsed).toBeGreaterThanOrEqual(beforeNight.simElapsed);
    expect(afterNight.zoom).toBeCloseTo(beforeNight.zoom, 2);
    expect(afterNight.centerX).toBeCloseTo(beforeNight.centerX, 1);
  });

  test("reports explicit asset error state on failed PNG request and recovers via Retry", async ({ page }) => {
    let failNext = true;
    await page.route("**/animals-sheet.png*", async (route) => {
      if (failNext) {
        await route.abort();
      } else {
        await route.continue();
      }
    });

    await page.goto("/?art=legacy&freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    const canvas = page.getByTestId("alley-canvas");
    await expect(canvas).toHaveAttribute("data-asset-state", "error", { timeout: 10_000 });
    await expect(canvas).toHaveAttribute("data-ready", "false");
    await expect(page.getByTestId("asset-error-banner")).toBeVisible();

    failNext = false;
    await page.getByTestId("asset-retry-btn").click();
    await expect(canvas).toHaveAttribute("data-asset-state", "ready", { timeout: 10_000 });
    await expect(canvas).toHaveAttribute("data-ready", "true");
    await expect(page.getByTestId("asset-error-banner")).toBeHidden();
  });

  test("emits zero passive wheel warnings when zooming with mouse wheel", async ({ page }) => {
    const warnings: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "warning" && msg.text().toLowerCase().includes("passive")) {
        warnings.push(msg.text());
      }
    });

    await page.goto("/?art=legacy&freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);
    const before = (await readCanvasStats(page)).zoom;
    await page.mouse.move(640, 400);
    await page.mouse.wheel(0, -120);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const after = (await readCanvasStats(page)).zoom;
    expect(after).toBeGreaterThan(before);
    expect(warnings).toEqual([]);
  });

  test("persists Show creator credit preference and hides credit in Focus Mode", async ({ page }) => {
    await page.goto("/?art=legacy&freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);

    await page.getByTestId("info-panel-btn").click();
    await page.getByTestId("toggle-creator-credit").uncheck();
    await expect(page.getByTestId("creator-credit")).toBeHidden();
    await page.reload();
    await waitForCanvasReady(page);
    await expect(page.getByTestId("creator-credit")).toBeHidden();

    await page.getByTestId("info-panel-btn").click();
    await page.getByTestId("toggle-creator-credit").check();
    await page.getByTestId("info-close-btn").click();
    await expect(page.getByTestId("creator-credit")).toBeVisible();

    await page.getByTestId("focus-mode-btn").click();
    await expect(page.getByTestId("creator-credit")).toBeHidden();
    await expect(page.getByTestId("exit-focus-btn")).toBeVisible();
    await page.getByTestId("exit-focus-btn").click();
    await expect(page.getByTestId("creator-credit")).toBeVisible();
  });

  test("opens Noticeboard with focus trap, persists edited note, closes Scenarios & textarea on Escape", async ({ page }) => {
    await page.goto("/?art=legacy&freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);

    await page.getByTestId("toggle-fixtures-btn").click();
    await expect(page.getByTestId("fixtures-panel")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("fixtures-panel")).toBeHidden();

    const pt1 = await getNoticeboardScreenCenter(page);
    await page.mouse.click(pt1.x, pt1.y);
    const panel = page.getByTestId("noticeboard-panel");
    await expect(panel).toBeVisible();
    await expect(page.getByTestId("noticeboard-github-link")).toHaveAttribute("href", "https://github.com/y0unglewis");

    await expect(page.getByTestId("noticeboard-close-btn")).toBeFocused();
    await page.keyboard.press("Tab");
    const focusInside = await page.evaluate(() =>
      Boolean(document.querySelector('[data-testid="noticeboard-panel"]')?.contains(document.activeElement)),
    );
    expect(focusInside).toBe(true);

    await page.getByTestId("noticeboard-note-input").fill("Meet by Cà Phê Hẻm at 5pm!");
    await page.getByTestId("noticeboard-save-btn").click();
    await page.getByTestId("noticeboard-close-btn").click();
    await expect(panel).toBeHidden();

    await page.reload();
    await waitForCanvasReady(page);
    await page.getByTestId("camera-zoom-in").click();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const pt2 = await getNoticeboardScreenCenter(page);
    await page.mouse.click(pt2.x, pt2.y);
    await expect(panel).toBeVisible();
    await expect(page.getByTestId("noticeboard-note-input")).toHaveValue("Meet by Cà Phê Hẻm at 5pm!");

    await page.getByTestId("noticeboard-note-input").focus();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });

  test("canceling a pointer gesture on the noticeboard does NOT open the dialog", async ({ page }) => {
    await page.goto("/?art=legacy&freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);

    const pt = await getNoticeboardScreenCenter(page);
    await page.evaluate(({ x, y }) => {
      const canvas = document.querySelector('[data-testid="alley-canvas"]') as HTMLCanvasElement;
      canvas.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, pointerId: 42, clientX: x, clientY: y }));
      canvas.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, cancelable: true, pointerId: 42, clientX: x, clientY: y }));
    }, pt);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await expect(page.getByTestId("noticeboard-panel")).toBeHidden();
  });

  test("camera zoom, drag-to-pan, fit, reset, and preservation across fixture and timezone switches", async ({ page }) => {
    await page.goto("/?art=legacy&freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);

    const before = await readCanvasStats(page);
    await page.getByTestId("camera-zoom-in").click();
    await page.getByTestId("camera-zoom-in").click();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const zoomed = await readCanvasStats(page);
    expect(zoomed.zoom).toBeGreaterThan(before.zoom);

    await page.mouse.move(640, 400);
    await page.mouse.down();
    await page.mouse.move(480, 400, { steps: 6 });
    await page.mouse.up();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const panned = await readCanvasStats(page);
    expect(panned.centerX).toBeGreaterThan(zoomed.centerX);

    await page.getByTestId("info-panel-btn").click();
    await page.getByTestId("timezone-select").selectOption("Asia/Tokyo");
    await page.getByTestId("info-close-btn").click();
    await page.getByTestId("toggle-fixtures-btn").click();
    await page.getByTestId("fixture-btn-high-activity").click();
    const preserved = await readCanvasStats(page);
    expect(preserved.zoom).toBeCloseTo(panned.zoom, 2);
    expect(preserved.centerX).toBeCloseTo(panned.centerX, 1);

    await page.getByTestId("camera-fit").click();
    expect((await readCanvasStats(page)).zoom).toBeLessThanOrEqual(zoomed.zoom);
    await page.getByTestId("camera-reset").click();
    expect((await readCanvasStats(page)).zoom).toBeCloseTo(before.zoom, 2);
  });

  test("handles Fullscreen API fallback and respects prefers-reduced-motion", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(document, "fullscreenEnabled", { value: false, configurable: true });
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?art=legacy&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);

    await page.getByTestId("fullscreen-btn").click();
    await expect(page.getByTestId("fullscreen-notice")).toBeVisible();

    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-reduced-motion", "true");
    const hashBefore = (await readCanvasStats(page)).pixelHash;
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const start = performance.now();
          const step = () => {
            if (performance.now() - start >= 600) resolve();
            else requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }),
    );
    expect((await readCanvasStats(page)).pixelHash).toBe(hashBefore);
  });

  test("responsive viewports fill screen with zero overflow across 7 sizes and mobile noticeboard fits", async ({ page }) => {
    const viewports: Array<[number, number]> = [
      [1920, 1080],
      [1366, 768],
      [1280, 800],
      [2560, 1080],
      [1024, 768],
      [768, 1024],
      [375, 812],
    ];

    for (const [width, height] of viewports) {
      await page.setViewportSize({ width, height });
      await page.goto("/?art=legacy&freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
      await waitForCanvasReady(page);

      const overflow = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        scrollH: document.documentElement.scrollHeight,
        innerH: window.innerHeight,
      }));
      expect(overflow.scrollW, `${width}x${height} horiz overflow`).toBeLessThanOrEqual(overflow.innerW);
      expect(overflow.scrollH, `${width}x${height} vert overflow`).toBeLessThanOrEqual(overflow.innerH);
    }

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?art=legacy&freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);
    await page.getByTestId("noticeboard-btn").click();
    const box = await page.getByTestId("noticeboard-panel").boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(box!.y + box!.height).toBeLessThanOrEqual(812);
  });

  test("visual regression (canvas-only, time-pinned): dawn, quiet day, busy day, dusk, busy night, HCMUTE, Residence 17, and Komorebi details", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });
    const canvas = page.getByTestId("alley-canvas");

    const captureCanvasPng = async (): Promise<Buffer> => {
      const dataUrl = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL("image/png"));
      return Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ""), "base64");
    };

    await page.goto("/?art=legacy&freezeClock=1&fixture=high-activity&time=2026-05-10T05:30:00Z&tz=UTC");
    await waitForCanvasReady(page);
    expect(await captureCanvasPng()).toMatchSnapshot("phase14-dawn.png");

    await page.goto("/?art=legacy&freezeClock=1&fixture=no-activity&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);
    expect(await captureCanvasPng()).toMatchSnapshot("phase14-day-quiet.png");

    await page.goto("/?art=legacy&freezeClock=1&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);
    expect(await captureCanvasPng()).toMatchSnapshot("phase14-day-busy.png");

    await page.goto("/?art=legacy&freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForCanvasReady(page);
    expect(await captureCanvasPng()).toMatchSnapshot("phase14-dusk.png");

    await page.goto("/?art=legacy&freezeClock=1&fixture=high-activity&time=2026-05-10T21:00:00Z&tz=UTC");
    await waitForCanvasReady(page);
    expect(await captureCanvasPng()).toMatchSnapshot("phase14-night-busy.png");

    await page.goto("/?art=legacy&freezeClock=1&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC&focus=hcmute");
    await waitForCanvasReady(page);
    expect(await captureCanvasPng()).toMatchSnapshot("phase14-detail-hcmute.png");

    await page.goto("/?art=legacy&freezeClock=1&fixture=high-activity&time=2026-05-10T21:00:00Z&tz=UTC&focus=residence17");
    await waitForCanvasReady(page);
    expect(await captureCanvasPng()).toMatchSnapshot("phase14-detail-residence17.png");

    await page.goto("/?art=legacy&freezeClock=1&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC&focus=komorebi");
    await waitForCanvasReady(page);
    expect(await captureCanvasPng()).toMatchSnapshot("phase14-detail-komorebi.png");
  });

  test("automatically transitions 16:59 -> 17:00 Day to Dusk while preserving simulation, seed, and camera", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install({ time: new Date("2026-05-10T16:59:50Z") });
    await page.goto("/?art=legacy&fixture=high-activity&tz=UTC");
    await waitForCanvasReady(page);

    const root = page.getByTestId("alley-experience");
    await expect(root).toHaveAttribute("data-lighting", "day");
    await expect(page.getByTestId("local-time-badge")).toHaveText("16h · Day");

    await page.getByTestId("camera-zoom-in").click();
    await page.mouse.move(640, 400);
    await page.mouse.down();
    await page.mouse.move(560, 400, { steps: 4 });
    await page.mouse.up();

    // Advance live animation frames before crossing 17:00
    await page.clock.runFor(450);

    const before = await readCanvasStats(page);
    const seedBefore = await root.getAttribute("data-scene-seed");
    expect(before.simElapsed).toBeGreaterThan(150);

    await page.clock.fastForward(15_000);
    await expect(root).toHaveAttribute("data-lighting", "dusk");
    await expect(page.getByTestId("local-time-badge")).toHaveText("17h · Dusk");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-lighting", "dusk");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const after = await readCanvasStats(page);
    const seedAfter = await root.getAttribute("data-scene-seed");
    expect(seedAfter).toBe(seedBefore);
    expect(after.simElapsed).toBeGreaterThanOrEqual(before.simElapsed);
    expect(after.zoom).toBeCloseTo(before.zoom, 2);
    expect(after.centerX).toBeCloseTo(before.centerX, 1);
    expect(after.centerY).toBeCloseTo(before.centerY, 1);
  });

  test("automatically regenerates date-based scene seed when crossing local midnight", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-05-10T23:59:50Z") });
    await page.goto("/?art=legacy&fixture=medium-activity&tz=UTC");
    await waitForCanvasReady(page);

    const root = page.getByTestId("alley-experience");
    await expect(root).toHaveAttribute("data-local-date", "2026-05-10");
    await expect(page.getByTestId("local-time-badge")).toHaveText("23h · Night");
    const seedBefore = await root.getAttribute("data-scene-seed");
    expect(seedBefore).toBeTruthy();

    await page.clock.fastForward(15_000);
    await expect(root).toHaveAttribute("data-local-date", "2026-05-11");
    await expect(page.getByTestId("local-time-badge")).toHaveText("00h · Night");
    const seedAfter = await root.getAttribute("data-scene-seed");
    expect(seedAfter).not.toBe(seedBefore);
  });

  test("refreshes local-time lighting when returning to a previously hidden/suspended tab", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-05-10T16:30:00Z") });
    await page.goto("/?art=legacy&fixture=medium-activity&tz=UTC");
    await waitForCanvasReady(page);

    const root = page.getByTestId("alley-experience");
    await expect(root).toHaveAttribute("data-lighting", "day");
    await expect(page.getByTestId("local-time-badge")).toHaveText("16h · Day");

    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    // Jump wall-clock time without firing scheduled timers (simulating OS sleep / suspended tab)
    await page.clock.setSystemTime(new Date("2026-05-10T19:15:00Z"));
    await expect(root).toHaveAttribute("data-lighting", "day");

    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: false, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    await expect(root).toHaveAttribute("data-lighting", "night");
    await expect(page.getByTestId("local-time-badge")).toHaveText("19h · Night");
  });
});
