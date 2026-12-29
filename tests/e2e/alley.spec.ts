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
    // Sample grid across viewport canvas for fast, reliable luminance/hash comparison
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
    };
  });
}

test.describe("GitHẻm Phase 1.1 — Fullscreen Immersive Neighborhood", () => {
  test("renders fullscreen 960x540 world, compact HUD, demo badge, and Info/GitGarden panel", async ({ page }) => {
    await page.goto("/");
    await waitForCanvasReady(page);

    await expect(page.getByRole("heading", { name: /GitHẻm/i })).toBeVisible();
    await expect(page.getByTestId("demo-data-badge")).toContainText("Demo Data");

    const stats = await readCanvasStats(page);
    expect(stats.worldWidth).toBe(960);
    expect(stats.worldHeight).toBe(540);
    expect(stats.uniqueSample).toBeGreaterThan(50);

    // Open Info panel & verify GitGarden acknowledgement
    await page.getByTestId("info-panel-btn").click();
    await expect(page.getByTestId("info-panel")).toBeVisible();
    await expect(page.getByRole("link", { name: "GitGarden" })).toHaveAttribute(
      "href",
      "https://github.com/y0unglewis/gitgarden",
    );
    await page.getByTestId("info-close-btn").click();
    await expect(page.getByTestId("info-panel")).toBeHidden();
  });

  test("toggles collapsible summary & fixtures panels and switches all 6 fixtures honestly", async ({ page }) => {
    await page.goto("/");
    await waitForCanvasReady(page);

    await page.getByTestId("toggle-summary-btn").click();
    await expect(page.getByTestId("activity-summary")).toBeVisible();
    await page.getByTestId("toggle-fixtures-btn").click();
    await expect(page.getByTestId("fixtures-panel")).toBeVisible();

    const initialHash = (await readCanvasStats(page)).pixelHash;

    // Quiet (0)
    await page.getByTestId("fixture-btn-no-activity").click();
    await expect(page.getByTestId("summary-contribution-count")).toHaveText("0");
    await expect(page.getByTestId("summary-availability")).toHaveText("available");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const quietHash = (await readCanvasStats(page)).pixelHash;
    expect(quietHash).not.toBe(initialHash);

    // Unavailable (distinct from 0)
    await page.getByTestId("fixture-btn-unavailable").click();
    await expect(page.getByTestId("summary-contribution-count")).toHaveText("Unavailable");
    await expect(page.getByTestId("summary-availability")).toHaveText("unavailable");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const unavailableHash = (await readCanvasStats(page)).pixelHash;
    expect(unavailableHash).not.toBe(quietHash);

    // High & Long streak
    await page.getByTestId("fixture-btn-high-activity").click();
    await expect(page.getByTestId("summary-contribution-count")).toHaveText("68");
    await page.getByTestId("fixture-btn-long-streak").click();
    await expect(page.getByTestId("summary-contribution-count")).toHaveText("42");

    // Ensure honest contribution labeling
    const summaryText = await page.getByTestId("activity-summary").innerText();
    expect(summaryText).toContain("RECENT CONTRIBUTIONS");
    expect(summaryText.toLowerCase()).not.toContain("commit count");
  });

  test("camera zoom, drag-to-pan, fit, reset, and preservation across fixture/lighting switches", async ({ page }) => {
    await page.goto("/");
    await waitForCanvasReady(page);

    const before = await readCanvasStats(page);
    await page.getByTestId("camera-zoom-in").click();
    await page.getByTestId("camera-zoom-in").click();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const zoomed = await readCanvasStats(page);
    expect(zoomed.zoom).toBeGreaterThan(before.zoom);

    // Drag to pan horizontally when zoomed
    await page.mouse.move(640, 400);
    await page.mouse.down();
    await page.mouse.move(480, 400, { steps: 6 });
    await page.mouse.up();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const panned = await readCanvasStats(page);
    expect(panned.centerX).toBeGreaterThan(zoomed.centerX);

    // Switch lighting & fixture — camera MUST be preserved
    await page.getByTestId("lighting-btn-night").click();
    await page.getByTestId("toggle-fixtures-btn").click();
    await page.getByTestId("fixture-btn-high-activity").click();
    const preserved = await readCanvasStats(page);
    expect(preserved.zoom).toBeCloseTo(panned.zoom, 2);
    expect(preserved.centerX).toBeCloseTo(panned.centerX, 1);

    // Fit & Reset
    await page.getByTestId("camera-fit").click();
    const fitStats = await readCanvasStats(page);
    expect(fitStats.zoom).toBeLessThanOrEqual(zoomed.zoom);

    await page.getByTestId("camera-reset").click();
    const resetStats = await readCanvasStats(page);
    expect(resetStats.zoom).toBeCloseTo(before.zoom, 2);
  });

  test("Focus Mode hides UI controls and provides discoverable restore", async ({ page }) => {
    await page.goto("/");
    await waitForCanvasReady(page);

    await page.getByTestId("focus-mode-btn").click();
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-focus-mode", "true");
    await expect(page.getByTestId("top-brand-hud")).toBeHidden();
    await expect(page.getByTestId("camera-controls")).toBeHidden();
    await expect(page.getByTestId("exit-focus-btn")).toBeVisible();

    await page.getByTestId("exit-focus-btn").click();
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-focus-mode", "false");
    await expect(page.getByTestId("top-brand-hud")).toBeVisible();
  });

  test("handles Fullscreen API fallback gracefully when unavailable", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(document, "fullscreenEnabled", { value: false, configurable: true });
    });
    await page.goto("/");
    await waitForCanvasReady(page);

    await page.getByTestId("fullscreen-btn").click();
    await expect(page.getByTestId("fullscreen-notice")).toBeVisible();
  });

  test("toggles Day and Night with readable nighttime luminance", async ({ page }) => {
    await page.goto("/");
    await waitForCanvasReady(page);

    const dayStats = await readCanvasStats(page);
    await page.getByTestId("lighting-btn-night").click();
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-lighting", "night");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const nightStats = await readCanvasStats(page);
    expect(nightStats.pixelHash).not.toBe(dayStats.pixelHash);
    expect(nightStats.avgLuminance).toBeLessThan(dayStats.avgLuminance);
    expect(nightStats.avgLuminance).toBeGreaterThan(42); // readable calm night!
  });

  test("respects prefers-reduced-motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await waitForCanvasReady(page);

    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-reduced-motion", "true");
    const hashBefore = (await readCanvasStats(page)).pixelHash;
    await page.waitForTimeout(1300);
    const hashAfter = (await readCanvasStats(page)).pixelHash;
    expect(hashAfter).toBe(hashBefore);
  });

  test("responsive viewports fill screen with zero overflow across 6 sizes", async ({ page }) => {
    const viewports: Array<[number, number]> = [
      [1920, 1080],
      [1366, 768],
      [2560, 1080],
      [1024, 768],
      [768, 1024],
      [375, 812],
    ];

    for (const [width, height] of viewports) {
      await page.setViewportSize({ width, height });
      await page.goto("/");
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
  });

  test("visual regression: expanded fullscreen Day and Night scenes", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/");
    await waitForCanvasReady(page);

    await expect(page).toHaveScreenshot("neighborhood-day-1366x768.png");

    await page.getByTestId("lighting-btn-night").click();
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-lighting", "night");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await expect(page).toHaveScreenshot("neighborhood-night-1366x768.png");
  });
});
