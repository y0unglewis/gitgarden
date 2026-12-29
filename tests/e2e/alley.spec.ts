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
    };
  });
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
    // Noticeboard anchor (342, 374), hitbox (328..356, 346..376) -> center (342, 361)
    return {
      x: rect.left + drawX + 342 * zoom,
      y: rect.top + drawY + 361 * zoom,
    };
  });
}

test.describe("GitHem Phase 1.3 — Living Neighborhood & Personal Landmarks", () => {
  test("renders official GitHem branding (no diacritics), creator credit, and Info/GitGarden panel", async ({ page }) => {
    await page.goto("/");
    await waitForCanvasReady(page);

    await expect(page).toHaveTitle(/GitHem/i);
    await expect(page.getByRole("heading", { name: "GitHem" })).toBeVisible();
    await expect(page.getByTestId("demo-data-badge")).toContainText("Demo Data");

    const credit = page.getByTestId("creator-credit");
    await expect(credit).toBeVisible();
    await expect(credit).toContainText("GitHem");
    await expect(credit).toContainText("Crafted by Lewis");
    await expect(page.getByTestId("creator-credit-link")).toHaveAttribute(
      "href",
      "https://github.com/y0unglewis",
    );

    const stats = await readCanvasStats(page);
    expect(stats.worldWidth).toBe(960);
    expect(stats.worldHeight).toBe(540);
    expect(stats.uniqueSample).toBeGreaterThan(60);

    await page.getByTestId("info-panel-btn").click();
    await expect(page.getByTestId("info-panel")).toBeVisible();
    await expect(page.getByRole("link", { name: "GitGarden" })).toHaveAttribute(
      "href",
      "https://github.com/y0unglewis/gitgarden",
    );
    await page.getByTestId("info-close-btn").click();
    await expect(page.getByTestId("info-panel")).toBeHidden();
  });

  test("persists Show creator credit preference and hides credit in Focus Mode", async ({ page }) => {
    await page.goto("/");
    await waitForCanvasReady(page);

    // Toggle credit off & verify persistence across reload
    await page.getByTestId("info-panel-btn").click();
    await page.getByTestId("toggle-creator-credit").uncheck();
    await expect(page.getByTestId("creator-credit")).toBeHidden();
    await page.reload();
    await waitForCanvasReady(page);
    await expect(page.getByTestId("creator-credit")).toBeHidden();

    // Toggle back on, then verify Focus Mode hides it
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

  test("opens interactive Noticeboard via world click (default & zoomed), HUD button, and persists edited note", async ({ page }) => {
    await page.goto("/");
    await waitForCanvasReady(page);

    // 1. Click world noticeboard at default zoom
    const pt1 = await getNoticeboardScreenCenter(page);
    await page.mouse.click(pt1.x, pt1.y);
    await expect(page.getByTestId("noticeboard-panel")).toBeVisible();
    await expect(page.getByTestId("noticeboard-github-link")).toHaveAttribute(
      "href",
      "https://github.com/y0unglewis",
    );
    await expect(page.getByTestId("noticeboard-portfolio-link")).toHaveCount(0);

    // Edit & persist message across reload
    await page.getByTestId("noticeboard-note-input").fill("Meet by Cà Phê Hẻm at 5pm!");
    await page.getByTestId("noticeboard-save-btn").click();
    await page.getByTestId("noticeboard-close-btn").click();
    await expect(page.getByTestId("noticeboard-panel")).toBeHidden();

    await page.reload();
    await waitForCanvasReady(page);

    // 2. Zoom in and open via world click again (verifying world-space hit-testing!)
    await page.getByTestId("camera-zoom-in").click();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const pt2 = await getNoticeboardScreenCenter(page);
    await page.mouse.click(pt2.x, pt2.y);
    await expect(page.getByTestId("noticeboard-panel")).toBeVisible();
    await expect(page.getByTestId("noticeboard-note-input")).toHaveValue("Meet by Cà Phê Hẻm at 5pm!");
    await page.getByTestId("noticeboard-close-btn").click();

    // 3. Keyboard-accessible button equivalent
    await page.getByTestId("noticeboard-btn").click();
    await expect(page.getByTestId("noticeboard-panel")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("noticeboard-panel")).toBeHidden();
  });

  test("toggles collapsible summary & fixtures, updates Room 17 lighting state honestly", async ({ page }) => {
    await page.goto("/");
    await waitForCanvasReady(page);

    await page.getByTestId("toggle-summary-btn").click();
    await expect(page.getByTestId("activity-summary")).toBeVisible();
    await page.getByTestId("toggle-fixtures-btn").click();
    await expect(page.getByTestId("fixtures-panel")).toBeVisible();

    await page.getByTestId("lighting-btn-night").click();
    expect((await readCanvasStats(page)).room17Lit).toBe("true");

    await page.getByTestId("fixture-btn-no-activity").click();
    await expect(page.getByTestId("summary-contribution-count")).toHaveText("0");
    expect((await readCanvasStats(page)).room17Lit).toBe("false");

    await page.getByTestId("fixture-btn-unavailable").click();
    await expect(page.getByTestId("summary-contribution-count")).toHaveText("Unavailable");
    expect((await readCanvasStats(page)).room17Lit).toBe("false");

    await page.getByTestId("fixture-btn-high-activity").click();
    await expect(page.getByTestId("summary-contribution-count")).toHaveText("68");
    expect((await readCanvasStats(page)).room17Lit).toBe("true");

    const summaryText = await page.getByTestId("activity-summary").innerText();
    expect(summaryText).toContain("RECENT CONTRIBUTIONS");
    expect(summaryText.toLowerCase()).not.toContain("commit count");
  });

  test("camera zoom, drag-to-pan, fit, reset, and preservation across state switches", async ({ page }) => {
    await page.goto("/");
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

    await page.getByTestId("lighting-btn-night").click();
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
    await page.goto("/");
    await waitForCanvasReady(page);

    await page.getByTestId("fullscreen-btn").click();
    await expect(page.getByTestId("fullscreen-notice")).toBeVisible();

    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-reduced-motion", "true");
    const hashBefore = (await readCanvasStats(page)).pixelHash;
    await page.waitForTimeout(1300);
    expect((await readCanvasStats(page)).pixelHash).toBe(hashBefore);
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

  test("canceling a pointer gesture on the noticeboard does NOT open the dialog", async ({ page }) => {
    await page.goto("/?freezeClock=1");
    await waitForCanvasReady(page);

    const pt = await getNoticeboardScreenCenter(page);
    await page.evaluate(({ x, y }) => {
      const canvas = document.querySelector('[data-testid="alley-canvas"]') as HTMLCanvasElement;
      canvas.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, pointerId: 42, clientX: x, clientY: y }));
      canvas.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, cancelable: true, pointerId: 42, clientX: x, clientY: y }));
    }, pt);
    await page.waitForTimeout(100);
    await expect(page.getByTestId("noticeboard-panel")).toBeHidden();
  });

  test("pressing Escape closes the noticeboard even when the textarea has focus", async ({ page }) => {
    await page.goto("/?freezeClock=1");
    await waitForCanvasReady(page);

    await page.getByTestId("noticeboard-btn").click();
    await expect(page.getByTestId("noticeboard-panel")).toBeVisible();
    const input = page.getByTestId("noticeboard-note-input");
    await input.focus();
    await expect(input).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("noticeboard-panel")).toBeHidden();
  });

  test("noticeboard dialog fits and stays usable on 375x812 mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?freezeClock=1");
    await waitForCanvasReady(page);

    await page.getByTestId("noticeboard-btn").click();
    const panel = page.getByTestId("noticeboard-panel");
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(box!.y + box!.height).toBeLessThanOrEqual(812);
    await expect(page.getByTestId("noticeboard-save-btn")).toBeVisible();
    await expect(page.getByTestId("noticeboard-close-btn")).toBeVisible();
  });

  test("living simulation populates NPCs and animals even during quiet zero-activity state", async ({ page }) => {
    await page.goto("/?freezeClock=1&fixture=no-activity&lighting=day");
    await waitForCanvasReady(page);

    const meta = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="alley-canvas"]') as HTMLCanvasElement;
      return {
        npcs: Number(c.dataset.npcCount ?? "0"),
        animals: Number(c.dataset.animalCount ?? "0"),
        frozen: c.dataset.simFrozen,
      };
    });
    expect(meta.frozen).toBe("true");
    expect(meta.animals).toBeGreaterThanOrEqual(5);
    expect(meta.npcs).toBeGreaterThanOrEqual(2);
  });

  test("visual regression: quiet day, busy day, busy night, HCMUTE, Residence 17, and Komorebi details", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });

    // 1. Quiet daytime
    await page.goto("/?freezeClock=1&fixture=no-activity&lighting=day");
    await waitForCanvasReady(page);
    await expect(page).toHaveScreenshot("phase13-quiet-day.png");

    // 2. Busy daytime
    await page.goto("/?freezeClock=1&fixture=high-activity&lighting=day");
    await waitForCanvasReady(page);
    await expect(page).toHaveScreenshot("phase13-busy-day.png");

    // 3. Busy nighttime
    await page.goto("/?freezeClock=1&fixture=high-activity&lighting=night");
    await waitForCanvasReady(page);
    await expect(page).toHaveScreenshot("phase13-busy-night.png");

    // 4. HCMUTE campus detail (zoomed in on right side)
    await page.goto("/?freezeClock=1&fixture=high-activity&lighting=day");
    await waitForCanvasReady(page);
    await page.evaluate(() => {
      (window as unknown as { __GITHEM_DEBUG__: { setCamera: (x: number, y: number, z: number) => void } }).__GITHEM_DEBUG__.setCamera(836, 265, 3);
    });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await expect(page).toHaveScreenshot("phase13-detail-hcmute.png");

    // 5. Residence No. 17 upstairs room & Rosé pixel-art portrait detail (night lit!)
    await page.goto("/?freezeClock=1&fixture=high-activity&lighting=night");
    await waitForCanvasReady(page);
    await page.evaluate(() => {
      (window as unknown as { __GITHEM_DEBUG__: { setCamera: (x: number, y: number, z: number) => void } }).__GITHEM_DEBUG__.setCamera(298, 206, 4);
    });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await expect(page).toHaveScreenshot("phase13-detail-residence17.png");

    // 6. Komorebi bookstore detail (木漏れ日, reading bench, reader, owner)
    await page.goto("/?freezeClock=1&fixture=high-activity&lighting=day");
    await waitForCanvasReady(page);
    await page.evaluate(() => {
      (window as unknown as { __GITHEM_DEBUG__: { setCamera: (x: number, y: number, z: number) => void } }).__GITHEM_DEBUG__.setCamera(72, 326, 3.5);
    });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await expect(page).toHaveScreenshot("phase13-detail-komorebi.png");
  });
});
