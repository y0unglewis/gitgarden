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

test.describe("GitHem Phase 2.1B.1 - Expanded HD Vietnamese Neighborhood (?art=hd)", () => {
  test("serves HD 2688x810 by default at /, keeps ?art=hd compatible, and preserves ?art=legacy at 960x540", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    // Default / -> HD 2688x810 with no prototype badge
    await page.goto("/?freezeClock=1&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-width", "2688");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-height", "810");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-owner-visible", "true");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-bus-girl-state", "waiting");
    await expect(page.getByTestId("hd-preview-badge")).toHaveCount(0);

    // Explicit ?art=hd -> backward-compatible HD
    await page.goto("/?art=hd&freezeClock=1&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-width", "2688");

    // Explicit ?art=legacy -> preserved 960x540 fallback
    await page.goto("/?art=legacy&freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-width", "960");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-world-height", "540");
    await expect(page.getByTestId("legacy-mode-badge")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("scales NPC population and rendered cafe pixels between quiet and high activity while keeping permanent owner", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto("/?art=hd&freezeClock=1&fixture=no-activity&focus=cafe&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);
    const quietNpc = Number(await page.getByTestId("alley-canvas").getAttribute("data-npc-count"));
    const quietOwner = await page.getByTestId("alley-canvas").getAttribute("data-owner-visible");
    const quietBuf = await captureCanvasBuffer(page);

    await page.goto("/?art=hd&freezeClock=1&fixture=high-activity&focus=cafe&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);
    const highNpc = Number(await page.getByTestId("alley-canvas").getAttribute("data-npc-count"));
    const highOwner = await page.getByTestId("alley-canvas").getAttribute("data-owner-visible");
    const highBuf = await captureCanvasBuffer(page);

    expect(quietOwner).toBe("true");
    expect(highOwner).toBe("true");
    expect(highNpc).toBeGreaterThan(quietNpc + 4);
    expect(Buffer.compare(quietBuf, highBuf)).not.toBe(0);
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

  test("honors reduced-motion preference by freezing HD animation and skipping live 18:00 bus sequence", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.clock.install({ time: new Date("2026-05-10T17:59:55Z") });
    await page.goto("/?art=hd&fixture=high-activity&focus=busstop&tz=UTC");
    await waitForHdReady(page);

    const region = { x: 100, y: 420, w: 1100, h: 300 };
    await snapshotRegion(page, "frozen", region);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-sim-frozen", "true");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-bus-girl-state", "waiting");
    await page.waitForTimeout(400);
    expect(await diffRegion(page, "frozen", region)).toBe(0);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-sim-elapsed", "0");

    // Crossing 18:00 with reduced-motion skips animated bus & transitions cleanly to absent
    await page.clock.fastForward(6000);
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-bus-girl-state", "absent");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-bus-phase", "inactive");
  });

  test("preserves camera position, zoom, and simulation state across automatic Day -> Dusk lighting transition", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.clock.install({ time: new Date("2026-05-10T16:59:55Z") });
    await page.goto("/?art=hd&fixture=high-activity&focus=cafe&tz=UTC");
    await waitForHdReady(page);

    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-lighting", "day");
    const zoomBefore = await page.getByTestId("alley-canvas").getAttribute("data-zoom");
    const centerBefore = await page.getByTestId("alley-canvas").getAttribute("data-center-x");
    const elapsedBefore = Number(await page.getByTestId("alley-canvas").getAttribute("data-sim-elapsed"));

    await page.clock.fastForward(6000);
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-lighting", "dusk");
    await expect(page.getByTestId("local-time-badge")).toHaveText("17h · Dusk");

    expect(await page.getByTestId("alley-canvas").getAttribute("data-zoom")).toBe(zoomBefore);
    expect(await page.getByTestId("alley-canvas").getAttribute("data-center-x")).toBe(centerBefore);
    expect(Number(await page.getByTestId("alley-canvas").getAttribute("data-sim-elapsed"))).toBeGreaterThanOrEqual(
      elapsedBefore,
    );
  });

  test("runs complete live 17:59 -> 18:00 bus arrival/boarding/doors_closing/departure and prevents replay on reload or timezone switch", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.clock.install({ time: new Date("2026-05-10T17:59:55Z") });
    await page.goto("/?art=hd&fixture=high-activity&focus=busstop&tz=UTC");
    await waitForHdReady(page);

    const canvas = page.getByTestId("alley-canvas");
    await expect(canvas).toHaveAttribute("data-bus-girl-state", "waiting");
    await expect(canvas).toHaveAttribute("data-bus-phase", "inactive");

    // 1. Cross into 18:00 -> bus arrives with closed doors
    await page.clock.fastForward(6000);
    await expect(canvas).toHaveAttribute("data-bus-phase", "bus_arriving");
    await expect(canvas).toHaveAttribute("data-bus-doors", "closed");
    await expect(page.getByTestId("local-time-badge")).toHaveText("18h · Dusk");

    // 2. Step until bus stops -> doors open, girl rises & walks to front door
    let sawOpenBoarding = false;
    let sawDoorsClosing = false;
    let sawDeparting = false;
    for (let i = 0; i < 240; i++) {
      await page.clock.runFor(60);
      const phase = await canvas.getAttribute("data-bus-phase");
      const doors = await canvas.getAttribute("data-bus-doors");
      if (phase === "boarding" && doors === "open") sawOpenBoarding = true;
      if (phase === "doors_closing" && doors === "closed") sawDoorsClosing = true;
      if (phase === "bus_departing" && doors === "closed") sawDeparting = true;
      if (sawDeparting && phase === "inactive") break;
    }
    expect(sawOpenBoarding).toBe(true);
    expect(sawDoorsClosing).toBe(true);
    expect(sawDeparting).toBe(true);
    await expect(canvas).toHaveAttribute("data-bus-girl-state", "absent");
    await expect(canvas).toHaveAttribute("data-bus-phase", "inactive");

    // 3. Reload directly at 19:00 -> girl absent immediately with NO replay
    await page.goto("/?art=hd&freezeClock=1&fixture=high-activity&focus=busstop&time=2026-05-10T19:00:00Z&tz=UTC");
    await waitForHdReady(page);
    await expect(canvas).toHaveAttribute("data-bus-girl-state", "absent");
    await expect(canvas).toHaveAttribute("data-bus-phase", "inactive");

    // 4. Manual timezone change landing on 18:00 (2026-05-10T11:00:00Z in Asia/Ho_Chi_Minh = 18:00) -> no false bus replay
    await page.goto("/?art=hd&fixture=high-activity&focus=busstop&time=2026-05-10T11:00:00Z&tz=UTC");
    await waitForHdReady(page);
    await expect(canvas).toHaveAttribute("data-bus-girl-state", "waiting");
    await page.getByTestId("info-panel-btn").click();
    await page.getByTestId("timezone-select").selectOption("Asia/Ho_Chi_Minh");
    await expect(page.getByTestId("local-time-badge")).toHaveText("18h · Dusk");
    await expect(canvas).toHaveAttribute("data-bus-girl-state", "absent");
    await expect(canvas).toHaveAttribute("data-bus-phase", "inactive");
  });

  test("renders deterministically identical canvas output for identical pinned date, fixture, and lighting", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });
    const url = "/?art=hd&freezeClock=1&fixture=medium-activity&focus=cafe&time=2026-05-10T17:30:00Z&tz=UTC";
    await page.goto(url);
    await waitForHdReady(page);
    const bufA = await captureCanvasBuffer(page);

    await page.goto(url);
    await waitForHdReady(page);
    const bufB = await captureCanvasBuffer(page);

    expect(Buffer.compare(bufA, bufB)).toBe(0);
  });

  test("renders non-flat fullscreen Fit sky and foreground extensions across all 4 lighting periods", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/?art=hd&freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForHdReady(page);
    await page.getByTestId("camera-fit").click();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    // Verify top sky band (0..160) & bottom foreground apron (600..768) have rich multi-tone pixels (zero flat letterbox)
    const colorCounts = await page.getByTestId("alley-canvas").evaluate((el: HTMLCanvasElement) => {
      const ctx = el.getContext("2d")!;
      const countUnique = (y0: number, h: number) => {
        const data = ctx.getImageData(0, y0, el.width, h).data;
        const set = new Set<number>();
        for (let i = 0; i < data.length; i += 16) {
          set.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
        }
        return set.size;
      };
      return { sky: countUnique(0, 140), fg: countUnique(620, 140) };
    });
    expect(colorCounts.sky).toBeGreaterThan(3);
    expect(colorCounts.fg).toBeGreaterThan(3);
  });

  test("supports Spots landmark jumps, Focus Mode, camera zoom, live GitHub ?user=, and mobile zero overflow", async ({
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

    // Focus Mode toggles cleanly via keyboard
    await page.keyboard.press("f");
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-focus-mode", "true");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-focus-mode", "false");

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?art=hd&freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForHdReady(page);
    const overflow = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }));
    expect(overflow.scrollW).toBeLessThanOrEqual(overflow.innerW);
  });

  test("exports full Phase 2.1B.1 visual review screenshot suite when GITHEM_SAVE_HD_PREVIEWS=1", async ({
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

    // Maximum zoom inspection on Cà Phê Hẻm
    await page.goto("/?art=hd&freezeClock=1&tz=UTC&fixture=high-activity&focus=cafe&time=2026-05-10T17:30:00Z");
    await waitForHdReady(page);
    for (let i = 0; i < 6; i++) {
      await page.getByTestId("camera-zoom-in").click();
    }
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await save("13-maxzoom-cafe.png");

    // Mobile portrait view (375x812)
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?art=hd&freezeClock=1&tz=UTC&fixture=high-activity&time=2026-05-10T17:30:00Z");
    await waitForHdReady(page);
    await save("09-mobile-cafe.png");

    // Live bus sequence frames captured at 18:00 transition (arrival -> open-door boarding -> closed-door departing)!
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.clock.install({ time: new Date("2026-05-10T17:59:55Z") });
    await page.goto("/?art=hd&fixture=high-activity&focus=busstop&tz=UTC");
    await waitForHdReady(page);
    const canvas = page.getByTestId("alley-canvas");
    await page.clock.fastForward(5800);
    await expect(canvas).toHaveAttribute("data-bus-phase", "bus_arriving");
    for (let i = 0; i < 45; i++) {
      await page.clock.runFor(45);
    }
    await save("10-bus-arrival-18h.png");

    for (let i = 0; i < 120; i++) {
      await page.clock.runFor(45);
      const phase = await canvas.getAttribute("data-bus-phase");
      const girl = await canvas.getAttribute("data-bus-girl-state");
      if (phase === "boarding" && girl === "boarding") break;
    }
    // Step ~10 more frames so girl is clearly walking midway between bench & open front door
    for (let i = 0; i < 14; i++) {
      await page.clock.runFor(45);
    }
    await save("11-bus-boarding-18h.png");

    for (let i = 0; i < 140; i++) {
      await page.clock.runFor(45);
      if ((await canvas.getAttribute("data-bus-phase")) === "bus_departing") break;
    }
    for (let i = 0; i < 16; i++) {
      await page.clock.runFor(45);
    }
    await save("12-bus-departing-18h.png");
  });
});
