import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SAVE_PREVIEWS = process.env.GITHEM_SAVE_HD_PREVIEWS === "1";
const PREVIEW_DIR =
  process.env.GITHEM_HD_PREVIEW_DIR ||
  path.resolve(
    process.cwd(),
    "test-results/hd-previews",
  );

async function waitForHdReady(page: Page): Promise<void> {
  const canvas = page.getByTestId("alley-canvas");
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("data-art-mode", "hd");
  await expect(canvas).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function captureCanvasBuffer(page: Page): Promise<Buffer> {
  const dataUrl = await page
    .getByTestId("alley-canvas")
    .evaluate((el: HTMLCanvasElement) => el.toDataURL("image/png"));
  return Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ""), "base64");
}

test.describe("GitHem Phase 2.1A - Experimental HD Cà Phê Hẻm Prototype (?art=hd)", () => {
  test("keeps legacy / at 960x540 and loads ?art=hd cleanly at 1440x810", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-width", "960");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-height", "540");

    await page.goto("/?art=hd&freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForHdReady(page);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-width", "1440");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-height", "810");
    await expect(page.getByTestId("hd-preview-badge")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("renders visually distinct Dawn, Day, Dusk, and Night lighting + quiet vs high activity", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });

    if (SAVE_PREVIEWS) {
      fs.mkdirSync(PREVIEW_DIR, { recursive: true });
    }

    const shots: Record<string, Buffer> = {};
    for (const [name, query] of [
      ["dawn", "fixture=high-activity&time=2026-05-10T05:30:00Z"],
      ["day", "fixture=high-activity&time=2026-05-10T12:00:00Z"],
      ["dusk", "fixture=high-activity&time=2026-05-10T17:30:00Z"],
      ["night", "fixture=high-activity&time=2026-05-10T21:00:00Z"],
      ["quiet", "fixture=no-activity&time=2026-05-10T12:00:00Z"],
    ] as const) {
      await page.goto(`/?art=hd&freezeClock=1&tz=UTC&${query}`);
      await waitForHdReady(page);
      const buf = await captureCanvasBuffer(page);
      shots[name] = buf;
      if (SAVE_PREVIEWS) {
        fs.writeFileSync(path.join(PREVIEW_DIR, `hd-${name}.png`), buf);
      }
    }

    expect(Buffer.compare(shots.dawn!, shots.day!)).not.toBe(0);
    expect(Buffer.compare(shots.day!, shots.dusk!)).not.toBe(0);
    expect(Buffer.compare(shots.dusk!, shots.night!)).not.toBe(0);
    expect(Buffer.compare(shots.quiet!, shots.day!)).not.toBe(0);

    // Save zoomed close-up on Cà Phê Hẻm facade, seal mascot, customers, counter, and Bánh Mì cart
    if (SAVE_PREVIEWS) {
      await page.goto("/?art=hd&freezeClock=1&tz=UTC&fixture=high-activity&time=2026-05-10T17:30:00Z");
      await waitForHdReady(page);
      await page.getByTestId("camera-zoom-in").click();
      await page.getByTestId("camera-zoom-in").click();
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      fs.writeFileSync(path.join(PREVIEW_DIR, "hd-dusk-closeup.png"), await captureCanvasBuffer(page));
    }
  });

  test("preserves live HD simulation elapsed time across automatic 16:59 -> 17:00 Dusk transition", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install({ time: new Date("2026-05-10T16:59:50Z") });
    await page.goto("/?art=hd&fixture=high-activity&tz=UTC");
    await waitForHdReady(page);

    await page.clock.runFor(450);
    const before = Number(await page.getByTestId("alley-canvas").getAttribute("data-sim-elapsed"));
    expect(before).toBeGreaterThan(150);

    await page.clock.fastForward(15_000);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-lighting", "dusk");
    await expect(page.getByTestId("local-time-badge")).toHaveText("17h · Dusk");

    const after = Number(await page.getByTestId("alley-canvas").getAttribute("data-sim-elapsed"));
    expect(after).toBeGreaterThanOrEqual(before);
  });

  test("supports live GitHub ?art=hd&user=high-dev, Focus Mode, zoom/pan, and 375x812 mobile", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?art=hd&freezeClock=1&user=high-dev&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForHdReady(page);
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "high-dev");

    const overflow = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }));
    expect(overflow.scrollW).toBeLessThanOrEqual(overflow.innerW);

    await page.getByTestId("camera-zoom-in").click();
    await page.getByTestId("focus-mode-btn").click();
    await expect(page.getByTestId("exit-focus-btn")).toBeVisible();
    await page.getByTestId("exit-focus-btn").click();
    await expect(page.getByTestId("hd-preview-badge")).toBeVisible();
  });
});
