import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SAVE_PREVIEWS = process.env.GITHEM_SAVE_HD_PREVIEWS === "1";
const PREVIEW_DIR =
  process.env.GITHEM_HD_PREVIEW_DIR ||
  path.resolve(process.cwd(), "test-results/hd-neighborhood-previews");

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

async function snapshotRegion(
  page: Page,
  key: string,
  rect: { x: number; y: number; w: number; h: number },
): Promise<void> {
  await page.getByTestId("alley-canvas").evaluate(
    (el, args) => {
      const canvas = el as HTMLCanvasElement;
      const off = document.createElement("canvas");
      off.width = args.r.w;
      off.height = args.r.h;
      const ctx = off.getContext("2d")!;
      ctx.drawImage(canvas, args.r.x, args.r.y, args.r.w, args.r.h, 0, 0, args.r.w, args.r.h);
      const store = (window as unknown as { __snap?: Record<string, Uint8ClampedArray> }).__snap ?? {};
      store[args.k] = ctx.getImageData(0, 0, args.r.w, args.r.h).data;
      (window as unknown as { __snap?: Record<string, Uint8ClampedArray> }).__snap = store;
    },
    { k: key, r: rect },
  );
}

async function diffRegion(
  page: Page,
  key: string,
  rect: { x: number; y: number; w: number; h: number },
): Promise<number> {
  return page.getByTestId("alley-canvas").evaluate(
    (el, args) => {
      const canvas = el as HTMLCanvasElement;
      const off = document.createElement("canvas");
      off.width = args.r.w;
      off.height = args.r.h;
      const ctx = off.getContext("2d")!;
      ctx.drawImage(canvas, args.r.x, args.r.y, args.r.w, args.r.h, 0, 0, args.r.w, args.r.h);
      const cur = ctx.getImageData(0, 0, args.r.w, args.r.h).data;
      const prev = (window as unknown as { __snap?: Record<string, Uint8ClampedArray> }).__snap?.[args.k];
      if (!prev) return -1;
      let changed = 0;
      for (let i = 0; i < cur.length; i += 4) {
        if (
          cur[i] !== prev[i] ||
          cur[i + 1] !== prev[i + 1] ||
          cur[i + 2] !== prev[i + 2] ||
          cur[i + 3] !== prev[i + 3]
        ) {
          changed++;
        }
      }
      return changed;
    },
    { k: key, r: rect },
  );
}

test.describe("GitHem Phase 2.1B - Expanded HD Vietnamese Neighborhood (?art=hd)", () => {
  test("keeps legacy / at 960x540 and loads expanded HD neighborhood at 2688x810", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-width", "960");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-height", "540");

    await page.goto("/?art=hd&freezeClock=1&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-width", "2688");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-height", "810");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-owner-visible", "true");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-bus-girl-state", "waiting");
    await expect(page.getByTestId("hd-preview-badge")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("renders live animated motion with female café owner visible and sky static", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/?art=hd&fixture=high-activity&focus=cafe&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);

    const activeRegion = { x: 180, y: 420, w: 980, h: 320 };
    const skyRegion = { x: 100, y: 20, w: 220, h: 40 };
    await snapshotRegion(page, "active", activeRegion);
    await snapshotRegion(page, "sky", skyRegion);
    const elapsedBefore = Number(await page.getByTestId("alley-canvas").getAttribute("data-sim-elapsed"));

    await page.waitForTimeout(1000);

    const elapsedAfter = Number(await page.getByTestId("alley-canvas").getAttribute("data-sim-elapsed"));
    expect(elapsedAfter).toBeGreaterThan(elapsedBefore + 400);
    expect(await diffRegion(page, "active", activeRegion)).toBeGreaterThan(200);
    expect(await diffRegion(page, "sky", skyRegion)).toBe(0);
  });

  test("honors reduced-motion preference by freezing HD animation and elapsed time", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/?art=hd&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);

    const region = { x: 100, y: 480, w: 1100, h: 260 };
    await snapshotRegion(page, "frozen", region);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-sim-frozen", "true");
    await page.waitForTimeout(500);
    expect(await diffRegion(page, "frozen", region)).toBe(0);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-sim-elapsed", "0");
  });

  test("triggers live 17:59 -> 18:00 bus arrival/departure and initializes absent when reloaded after 18:00", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.clock.install({ time: new Date("2026-05-10T17:59:55Z") });
    await page.goto("/?art=hd&fixture=high-activity&focus=busstop&tz=UTC");
    await waitForHdReady(page);

    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-bus-girl-state", "waiting");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-bus-phase", "inactive");

    // Advance across 18:00 boundary -> bus arrives automatically!
    await page.clock.fastForward(6000);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-bus-phase", "bus_arriving");
    await expect(page.getByTestId("local-time-badge")).toHaveText("18h · Dusk");

    // Reload directly at 19:00 -> girl absent immediately with NO replay!
    await page.goto("/?art=hd&freezeClock=1&fixture=high-activity&focus=busstop&time=2026-05-10T19:00:00Z&tz=UTC");
    await waitForHdReady(page);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-bus-girl-state", "absent");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-bus-phase", "inactive");
  });

  test("supports Spots landmark jumps, Focus Mode, live GitHub ?user=, and mobile zero overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/?art=hd&freezeClock=1&user=high-dev&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "high-dev");

    await page.getByTestId("hd-spots-toggle").click();
    await expect(page.getByTestId("hd-spots-panel")).toBeVisible();
    await page.getByTestId("hd-spot-hcmute").click();
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-center-x", "2008.0");

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?art=hd&freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForHdReady(page);
    const overflow = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }));
    expect(overflow.scrollW).toBeLessThanOrEqual(overflow.innerW);
  });

  test("exports full Phase 2.1B visual review screenshot suite when GITHEM_SAVE_HD_PREVIEWS=1", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });
    if (SAVE_PREVIEWS) {
      fs.mkdirSync(PREVIEW_DIR, { recursive: true });
    }

    const save = async (name: string) => {
      const buf = await captureCanvasBuffer(page);
      if (SAVE_PREVIEWS) {
        fs.writeFileSync(path.join(PREVIEW_DIR, name), buf);
      }
      return buf;
    };

    // Full neighborhood panorama across Dawn, Day, Dusk, Night (Fit view)
    const panos: Record<string, Buffer> = {};
    for (const [period, time] of [
      ["dawn", "2026-05-10T05:30:00Z"],
      ["day", "2026-05-10T12:00:00Z"],
      ["dusk", "2026-05-10T17:30:00Z"],
      ["night", "2026-05-10T21:00:00Z"],
    ] as const) {
      await page.goto(`/?art=hd&freezeClock=1&tz=UTC&fixture=high-activity&time=${time}`);
      await waitForHdReady(page);
      await page.getByTestId("camera-fit").click();
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      panos[period] = await save(`01-neighborhood-${period}.png`);
    }

    expect(Buffer.compare(panos.dawn!, panos.day!)).not.toBe(0);
    expect(Buffer.compare(panos.day!, panos.dusk!)).not.toBe(0);
    expect(Buffer.compare(panos.dusk!, panos.night!)).not.toBe(0);

    if (!SAVE_PREVIEWS) return;

    // Landmark close-ups (Dusk 17:30 & Day 12:00)
    const closeups: Array<[string, string, string]> = [
      ["02-komorebi-grocery.png", "komorebi", "2026-05-10T17:30:00Z"],
      ["03-residence17.png", "residence17", "2026-05-10T17:30:00Z"],
      ["04-cafe-female-owner.png", "cafe", "2026-05-10T17:30:00Z"],
      ["05-repair-hem18.png", "repair", "2026-05-10T12:00:00Z"],
      ["06-hcmute-students.png", "hcmute", "2026-05-10T12:00:00Z"],
      ["07-busstop-before-18h.png", "busstop", "2026-05-10T17:30:00Z"],
      ["08-quiet-cafe.png", "cafe", "2026-05-10T12:00:00Z"],
    ];
    for (const [file, focus, time] of closeups) {
      const fixture = file === "08-quiet-cafe.png" ? "no-activity" : "high-activity";
      await page.goto(`/?art=hd&freezeClock=1&tz=UTC&fixture=${fixture}&focus=${focus}&time=${time}`);
      await waitForHdReady(page);
      await save(file);
    }

    // Mobile portrait view (375x812)
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?art=hd&freezeClock=1&tz=UTC&fixture=high-activity&time=2026-05-10T17:30:00Z");
    await waitForHdReady(page);
    await save("09-mobile-cafe.png");

    // Live bus arrival/boarding shot captured at 18:00 transition!
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.clock.install({ time: new Date("2026-05-10T17:59:55Z") });
    await page.goto("/?art=hd&fixture=high-activity&focus=busstop&tz=UTC");
    await waitForHdReady(page);
    await page.clock.fastForward(5800);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-bus-phase", "bus_arriving");
    for (let i = 0; i < 65; i++) {
      await page.clock.runFor(45);
    }
    await save("10-bus-arrival-18h.png");
  });
});
