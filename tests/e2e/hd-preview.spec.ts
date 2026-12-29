import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SAVE_PREVIEWS = process.env.GITHEM_SAVE_HD_PREVIEWS === "1";
const PREVIEW_DIR =
  process.env.GITHEM_HD_PREVIEW_DIR ||
  path.resolve(process.cwd(), "test-results/hd-previews");

async function waitForHdReady(page: Page): Promise<void> {
  const canvas = page.getByTestId("alley-canvas");
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("data-art-mode", "hd");
  await expect(canvas).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
}

async function captureCanvasBuffer(page: Page): Promise<Buffer> {
  const dataUrl = await page
    .getByTestId("alley-canvas")
    .evaluate((el: HTMLCanvasElement) => el.toDataURL("image/png"));
  return Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ""), "base64");
}

async function sampleRegionBytes(
  page: Page,
  rect: { x: number; y: number; w: number; h: number },
): Promise<number[]> {
  return page.getByTestId("alley-canvas").evaluate((el, r) => {
    const canvas = el as HTMLCanvasElement;
    const off = document.createElement("canvas");
    off.width = r.w;
    off.height = r.h;
    const ctx = off.getContext("2d")!;
    ctx.drawImage(canvas, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    return Array.from(ctx.getImageData(0, 0, r.w, r.h).data);
  }, rect);
}

function countChangedPixels(a: number[], b: number[]): number {
  let changed = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (
      a[i] !== b[i] ||
      a[i + 1] !== b[i + 1] ||
      a[i + 2] !== b[i + 2] ||
      a[i + 3] !== b[i + 3]
    ) {
      changed++;
    }
  }
  return changed;
}

test.describe("GitHem Phase 2.1A.1 - Experimental HD Cà Phê Hẻm Prototype (?art=hd)", () => {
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

  test("renders live animated motion in barista doorway, sidewalk walkers, and road traffic while keeping sky static", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1440, height: 810 });
    await page.goto("/?art=hd&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);

    const regions = {
      baristaDoorway: { x: 640, y: 425, w: 95, h: 120 },
      sidewalkWalkers: { x: 100, y: 550, w: 1200, h: 112 },
      roadwayTraffic: { x: 200, y: 668, w: 1100, h: 138 },
      upperSky: { x: 80, y: 20, w: 200, h: 50 },
    };

    const before = {
      baristaDoorway: await sampleRegionBytes(page, regions.baristaDoorway),
      sidewalkWalkers: await sampleRegionBytes(page, regions.sidewalkWalkers),
      roadwayTraffic: await sampleRegionBytes(page, regions.roadwayTraffic),
      upperSky: await sampleRegionBytes(page, regions.upperSky),
    };
    const elapsedBefore = Number(await page.getByTestId("alley-canvas").getAttribute("data-sim-elapsed"));

    await page.waitForTimeout(1200);

    const after = {
      baristaDoorway: await sampleRegionBytes(page, regions.baristaDoorway),
      sidewalkWalkers: await sampleRegionBytes(page, regions.sidewalkWalkers),
      roadwayTraffic: await sampleRegionBytes(page, regions.roadwayTraffic),
      upperSky: await sampleRegionBytes(page, regions.upperSky),
    };
    const elapsedAfter = Number(await page.getByTestId("alley-canvas").getAttribute("data-sim-elapsed"));

    expect(elapsedAfter).toBeGreaterThan(elapsedBefore + 600);
    expect(countChangedPixels(before.baristaDoorway, after.baristaDoorway)).toBeGreaterThan(20);
    expect(countChangedPixels(before.sidewalkWalkers, after.sidewalkWalkers)).toBeGreaterThan(200);
    expect(countChangedPixels(before.roadwayTraffic, after.roadwayTraffic)).toBeGreaterThan(200);
    expect(countChangedPixels(before.upperSky, after.upperSky)).toBe(0);
  });

  test("honors reduced-motion preference by freezing HD animation and simulation elapsed time", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 810 });
    await page.goto("/?art=hd&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);

    const region = { x: 100, y: 550, w: 1200, h: 250 };
    const snapA = await sampleRegionBytes(page, region);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-sim-elapsed", "0");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-sim-frozen", "true");

    await page.waitForTimeout(600);

    const snapB = await sampleRegionBytes(page, region);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-sim-elapsed", "0");
    expect(countChangedPixels(snapA, snapB)).toBe(0);
  });

  test("reflects activity density in DOM counters and rendered café/seating region", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 810 });
    const cafeRegion = { x: 440, y: 420, w: 560, h: 230 };

    const stats: Record<string, { npcs: number; traffic: number; animals: number }> = {};
    const cafeSnaps: Record<string, number[]> = {};

    for (const fixture of ["no-activity", "low-activity", "medium-activity", "high-activity"] as const) {
      await page.goto(`/?art=hd&freezeClock=1&tz=UTC&fixture=${fixture}&time=2026-05-10T12:00:00Z`);
      await waitForHdReady(page);
      const canvas = page.getByTestId("alley-canvas");
      stats[fixture] = {
        npcs: Number(await canvas.getAttribute("data-npc-count")),
        traffic: Number(await canvas.getAttribute("data-traffic-count")),
        animals: Number(await canvas.getAttribute("data-animal-count")),
      };
      if (fixture === "no-activity" || fixture === "high-activity") {
        cafeSnaps[fixture] = await sampleRegionBytes(page, cafeRegion);
      }
    }

    expect(stats["no-activity"]!.animals).toBe(2);
    expect(stats["low-activity"]!.npcs).toBeGreaterThan(stats["no-activity"]!.npcs);
    expect(stats["medium-activity"]!.npcs).toBeGreaterThan(stats["low-activity"]!.npcs);
    expect(stats["high-activity"]!.npcs).toBeGreaterThan(stats["medium-activity"]!.npcs);
    expect(stats["high-activity"]!.traffic).toBeGreaterThan(stats["no-activity"]!.traffic);
    expect(countChangedPixels(cafeSnaps["no-activity"]!, cafeSnaps["high-activity"]!)).toBeGreaterThan(1000);
  });

  test("renders visually distinct Dawn, Day, Dusk, and Night lighting and exports review previews", async ({
    page,
  }) => {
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

    if (SAVE_PREVIEWS) {
      // Dusk close-up (2 zoom steps)
      await page.goto("/?art=hd&freezeClock=1&tz=UTC&fixture=high-activity&time=2026-05-10T17:30:00Z");
      await waitForHdReady(page);
      await page.getByTestId("camera-zoom-in").click();
      await page.getByTestId("camera-zoom-in").click();
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      );
      fs.writeFileSync(path.join(PREVIEW_DIR, "hd-dusk-closeup.png"), await captureCanvasBuffer(page));

      // Dusk max zoom (4x) for inspecting unified counter, barista occlusion, and seated customers
      for (let i = 0; i < 4; i++) {
        await page.getByTestId("camera-zoom-in").click();
      }
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      );
      fs.writeFileSync(path.join(PREVIEW_DIR, "hd-dusk-maxzoom.png"), await captureCanvasBuffer(page));

      // Mobile viewport screenshot (375x812)
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto("/?art=hd&freezeClock=1&tz=UTC&fixture=high-activity&time=2026-05-10T17:30:00Z");
      await waitForHdReady(page);
      fs.writeFileSync(path.join(PREVIEW_DIR, "hd-mobile.png"), await captureCanvasBuffer(page));
    }
  });

  test("preserves live HD simulation and camera across automatic 16:59 -> 17:00 Dusk transition", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install({ time: new Date("2026-05-10T16:59:50Z") });
    await page.goto("/?art=hd&fixture=high-activity&tz=UTC");
    await waitForHdReady(page);

    await page.getByTestId("camera-zoom-in").click();
    const zoomBefore = await page.getByTestId("alley-canvas").getAttribute("data-zoom");
    const cxBefore = await page.getByTestId("alley-canvas").getAttribute("data-center-x");
    const cyBefore = await page.getByTestId("alley-canvas").getAttribute("data-center-y");

    await page.clock.runFor(450);
    const before = Number(await page.getByTestId("alley-canvas").getAttribute("data-sim-elapsed"));
    expect(before).toBeGreaterThan(150);

    await page.clock.fastForward(15_000);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-lighting", "dusk");
    await expect(page.getByTestId("local-time-badge")).toHaveText("17h · Dusk");

    const after = Number(await page.getByTestId("alley-canvas").getAttribute("data-sim-elapsed"));
    expect(after).toBeGreaterThanOrEqual(before);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-zoom", zoomBefore!);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-center-x", cxBefore!);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-center-y", cyBefore!);
  });

  test("supports live GitHub ?art=hd&user=high-dev, Focus Mode, zoom/pan, and 375x812 mobile", async ({
    page,
  }) => {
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
