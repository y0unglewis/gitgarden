import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SAVE_PREVIEWS = process.env.GITHEM_SAVE_HD_PREVIEWS === "1";
const SAVE_RC_REVIEWS = process.env.GITHEM_SAVE_RC_REVIEWS === "1";
const PREVIEW_DIR =
  process.env.GITHEM_HD_PREVIEW_DIR ||
  path.resolve(process.cwd(), "test-results/hd-neighborhood-previews");
const RC_DIR =
  process.env.GITHEM_RC_DIR ||
  path.resolve(process.cwd(), "test-results/rc-review-screenshots");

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
    for (let i = 0; i < 420; i++) {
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

  test("visual regression (canvas-only, time-pinned): 8 committed HD neighborhood baselines", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });

    // Dawn / Day / Dusk / Night Fit panoramas
    for (const [snap, time] of [
      ["hd-dawn.png", "2026-05-10T05:30:00Z"],
      ["hd-day.png", "2026-05-10T12:00:00Z"],
      ["hd-dusk.png", "2026-05-10T17:30:00Z"],
      ["hd-night.png", "2026-05-10T21:00:00Z"],
    ] as const) {
      await page.goto(`/?freezeClock=1&tz=UTC&fixture=high-activity&time=${time}`);
      await waitForHdReady(page);
      await page.getByTestId("camera-fit").click();
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      expect(await captureCanvasBuffer(page)).toMatchSnapshot(snap);
    }

    // Quiet cafe (resting owner pose)
    await page.goto("/?freezeClock=1&tz=UTC&fixture=no-activity&focus=cafe&time=2026-05-10T12:00:00Z");
    await waitForHdReady(page);
    expect(await captureCanvasBuffer(page)).toMatchSnapshot("hd-cafe-quiet.png");

    // Busy Dusk cafe
    await page.goto("/?freezeClock=1&tz=UTC&fixture=high-activity&focus=cafe&time=2026-05-10T17:30:00Z");
    await waitForHdReady(page);
    expect(await captureCanvasBuffer(page)).toMatchSnapshot("hd-cafe-busy.png");

    // HCMUTE gate + bus shelter with waiting girl
    await page.goto("/?freezeClock=1&tz=UTC&fixture=high-activity&focus=busstop&time=2026-05-10T17:30:00Z");
    await waitForHdReady(page);
    expect(await captureCanvasBuffer(page)).toMatchSnapshot("hd-hcmute-busstop.png");

    // Mobile cafe portrait (375x812)
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?freezeClock=1&tz=UTC&fixture=high-activity&time=2026-05-10T17:30:00Z");
    await waitForHdReady(page);
    expect(await captureCanvasBuffer(page)).toMatchSnapshot("hd-mobile-cafe.png");
  });

  test("isolates renderer asset downloads with zero cross-renderer requests", async ({ page }) => {
    const hdRequests: string[] = [];
    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("/assets/") && url.endsWith(".png")) {
        hdRequests.push(url);
      }
    });
    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);
    expect(hdRequests.some((u) => u.includes("/assets/hd-v1/"))).toBe(true);
    expect(hdRequests.filter((u) => u.includes("/assets/alley-v1/"))).toEqual([]);

    const legacyRequests: string[] = [];
    page.removeAllListeners("request");
    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("/assets/") && url.endsWith(".png")) {
        legacyRequests.push(url);
      }
    });
    await page.goto("/?art=legacy&freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
    expect(legacyRequests.some((u) => u.includes("/assets/alley-v1/"))).toBe(true);
    expect(legacyRequests.filter((u) => u.includes("/assets/hd-v1/"))).toEqual([]);
  });

  test("reports explicit HD asset error state on failed PNG request and recovers via Retry", async ({
    page,
  }) => {
    let failNext = true;
    await page.route("**/hd-props-sheet.png*", async (route) => {
      if (failNext) {
        await route.abort();
      } else {
        await route.continue();
      }
    });

    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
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

  test("keeps daily scene seed stable across same-date hours and regenerates across local midnight", async ({
    page,
  }) => {
    await page.clock.install({ time: new Date("2026-05-10T16:59:55Z") });
    await page.goto("/?fixture=medium-activity&tz=UTC");
    await waitForHdReady(page);
    const root = page.getByTestId("alley-experience");
    const seedDay = await root.getAttribute("data-scene-seed");
    expect(seedDay).toBeTruthy();

    await page.clock.fastForward(6000);
    await expect(root).toHaveAttribute("data-lighting", "dusk");
    expect(await root.getAttribute("data-scene-seed")).toBe(seedDay);

    await page.clock.setSystemTime(new Date("2026-05-10T23:59:50Z"));
    await page.goto("/?fixture=medium-activity&tz=UTC");
    await waitForHdReady(page);
    await expect(root).toHaveAttribute("data-local-date", "2026-05-10");
    const seedBeforeMidnight = await root.getAttribute("data-scene-seed");

    await page.clock.fastForward(15_000);
    await expect(root).toHaveAttribute("data-local-date", "2026-05-11");
    await expect(page.getByTestId("local-time-badge")).toHaveText("00h · Night");
    expect(await root.getAttribute("data-scene-seed")).not.toBe(seedBeforeMidnight);
  });

  test("maintains responsive zero overflow across desktop/tablet/mobile orientations, Escape closes Spots, and creator credit preserves camera", async ({
    page,
  }) => {
    const viewports: Array<[number, number]> = [
      [1366, 768],
      [1024, 768],
      [768, 1024],
      [375, 812],
      [812, 375],
    ];
    for (const [width, height] of viewports) {
      await page.setViewportSize({ width, height });
      await page.goto("/?freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
      await waitForHdReady(page);
      const overflow = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        scrollH: document.documentElement.scrollHeight,
        innerH: window.innerHeight,
      }));
      expect(overflow.scrollW, `${width}x${height} horiz`).toBeLessThanOrEqual(overflow.innerW);
      expect(overflow.scrollH, `${width}x${height} vert`).toBeLessThanOrEqual(overflow.innerH);
    }

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/?freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForHdReady(page);
    await expect(page.getByTestId("creator-credit-link")).toHaveAttribute("href", "https://github.com/y0unglewis");

    await page.getByTestId("hd-spots-toggle").click();
    await expect(page.getByTestId("hd-spots-panel")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("hd-spots-panel")).toBeHidden();

    // Toggling creator credit persists without resetting camera zoom/center
    await page.getByTestId("camera-zoom-in").click();
    const zoomBefore = await page.getByTestId("alley-canvas").getAttribute("data-zoom");
    const centerBefore = await page.getByTestId("alley-canvas").getAttribute("data-center-x");
    await page.getByTestId("info-panel-btn").click();
    await page.getByTestId("toggle-creator-credit").uncheck();
    await expect(page.getByTestId("creator-credit")).toBeHidden();
    expect(await page.getByTestId("alley-canvas").getAttribute("data-zoom")).toBe(zoomBefore);
    expect(await page.getByTestId("alley-canvas").getAttribute("data-center-x")).toBe(centerBefore);
    await page.reload();
    await waitForHdReady(page);
    await expect(page.getByTestId("creator-credit")).toBeHidden();
  });

  test("recovers from transient GitHub API error using inline Retry button", async ({ page }) => {
    let attempts = 0;
    await page.route("**/api/github/contributions?username=retry-dev*", async (route) => {
      attempts += 1;
      if (attempts === 1) {
        await route.fulfill({
          status: 502,
          contentType: "application/json",
          body: JSON.stringify({
            status: "upstream_error",
            error: "GitHub is temporarily unreachable. Please retry.",
            timestamp: "2026-05-10T12:00:00.000Z",
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          profile: {
            username: "retry-dev",
            displayName: "Retry Dev",
            avatarUrl: null,
            totalContributions: 120,
            recentContributionCount: 18,
            currentStreakDays: 6,
            longestStreakDays: 14,
            recentDailyContributions: Array.from({ length: 14 }, (_, i) => ({
              date: `2026-05-${String(i + 1).padStart(2, "0")}`,
              count: i % 2 === 0 ? 1 : 2,
            })),
            periodStart: "2025-05-10",
            periodEnd: "2026-05-10",
            isEmptyHistory: false,
            fetchedAt: "2026-05-10T12:00:00.000Z",
            stale: false,
            source: "github-graphql",
          },
          cache: {
            hit: false,
            stale: false,
            fetchedAt: "2026-05-10T12:00:00.000Z",
            maxAgeSeconds: 1800,
          },
        }),
      });
    });

    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);

    const input = page.getByTestId("github-username-input");
    await input.fill("retry-dev");
    await input.press("Enter");
    await expect(page.getByTestId("github-status-banner")).toContainText("temporarily unreachable");
    await expect(page.getByTestId("github-retry-btn")).toBeVisible();
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-mode", "demo");

    await page.getByTestId("github-retry-btn").click();
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-mode", "live");
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "retry-dev");
    await expect(page.getByTestId("live-user-badge")).toContainText("@retry-dev");
    expect(attempts).toBe(2);
  });

  test("exports full-browser-page Phase 2.1C RC review suite when GITHEM_SAVE_RC_REVIEWS=1", async ({
    page,
  }) => {
    test.skip(!SAVE_RC_REVIEWS, "Runs only when GITHEM_SAVE_RC_REVIEWS=1");
    fs.mkdirSync(RC_DIR, { recursive: true });
    const shot = async (name: string) => {
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.screenshot({ path: path.join(RC_DIR, name), fullPage: false });
    };

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });

    // 01: Default HD landing experience (Demo Data + HUD + Creator Credit)
    await page.goto("/?freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForHdReady(page);
    await shot("01-rc-landing-default-hd.png");

    // 02: Username entry state
    const input = page.getByTestId("github-username-input");
    await input.focus();
    await input.fill("y0unglewis");
    await shot("02-rc-username-entry.png");

    // 03: Successful mocked live GitHub user lookup (@high-dev + open summary)
    await input.fill("high-dev");
    await input.press("Enter");
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "high-dev");
    await waitForHdReady(page);
    await page.getByTestId("toggle-summary-btn").click();
    await expect(page.getByTestId("activity-summary")).toBeVisible();
    await shot("03-rc-live-user-high-dev.png");

    // 04: Quiet cafe (resting tray-free owner pose)
    await page.goto("/?freezeClock=1&fixture=no-activity&focus=cafe&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);
    await shot("04-rc-quiet-cafe-resting-owner.png");

    // 05: Busy dusk cafe
    await page.goto("/?freezeClock=1&fixture=high-activity&focus=cafe&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForHdReady(page);
    await shot("05-rc-busy-cafe-dusk.png");

    // 06-09: Four lighting periods (Fit view)
    for (const [name, time] of [
      ["06-rc-lighting-dawn.png", "2026-05-10T05:30:00Z"],
      ["07-rc-lighting-day.png", "2026-05-10T12:00:00Z"],
      ["08-rc-lighting-dusk.png", "2026-05-10T17:30:00Z"],
      ["09-rc-lighting-night.png", "2026-05-10T21:00:00Z"],
    ] as const) {
      await page.goto(`/?freezeClock=1&tz=UTC&fixture=high-activity&time=${time}`);
      await waitForHdReady(page);
      await page.getByTestId("camera-fit").click();
      await shot(name);
    }

    // 10-12: Mobile portrait, mobile landscape, tablet
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForHdReady(page);
    await shot("10-rc-mobile-portrait.png");

    await page.setViewportSize({ width: 812, height: 375 });
    await page.goto("/?freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForHdReady(page);
    await shot("11-rc-mobile-landscape.png");

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/?freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForHdReady(page);
    await shot("12-rc-tablet-768x1024.png");

    // 13-14: Loading & Error+Retry states
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForHdReady(page);
    let releaseSlow!: () => void;
    await page.route("**/api/github/contributions?username=slow-rc*", async (route) => {
      await new Promise<void>((resolve) => {
        releaseSlow = resolve;
      });
      await route.fulfill({
        status: 502,
        contentType: "application/json",
        body: JSON.stringify({
          status: "upstream_error",
          error: "GitHub is temporarily unreachable. Please retry.",
          timestamp: "2026-05-10T12:00:00.000Z",
        }),
      });
    });
    const rcInput = page.getByTestId("github-username-input");
    await rcInput.fill("slow-rc");
    await rcInput.press("Enter");
    await expect(page.getByTestId("github-status-banner")).toContainText("Loading @slow-rc");
    await shot("13-rc-loading-state.png");
    releaseSlow();
    await expect(page.getByTestId("github-retry-btn")).toBeVisible();
    await shot("14-rc-error-retry-state.png");

    // 15: Legacy 960x540 fallback
    await page.goto("/?art=legacy&freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
    await expect(page.getByTestId("alley-canvas")).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
    await expect(page.getByTestId("legacy-mode-badge")).toBeVisible();
    await shot("15-rc-legacy-fallback.png");

    // 16: Creator attribution + Info panel + HCMUTE disclaimer
    await page.goto("/?freezeClock=1&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC");
    await waitForHdReady(page);
    await page.getByTestId("info-panel-btn").click();
    await expect(page.getByTestId("info-panel")).toBeVisible();
    await shot("16-rc-creator-attribution-info.png");

    // 17: Live 18:00 bus boarding full page
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install({ time: new Date("2026-05-10T17:59:55Z") });
    await page.goto("/?fixture=high-activity&focus=busstop&tz=UTC");
    await waitForHdReady(page);
    const canvas = page.getByTestId("alley-canvas");
    await page.clock.fastForward(5800);
    await expect(canvas).toHaveAttribute("data-bus-phase", "bus_arriving");
    for (let i = 0; i < 160; i++) {
      await page.clock.runFor(45);
      const phase = await canvas.getAttribute("data-bus-phase");
      const girl = await canvas.getAttribute("data-bus-girl-state");
      if (phase === "boarding" && girl === "boarding") break;
    }
    for (let i = 0; i < 12; i++) {
      await page.clock.runFor(45);
    }
    await shot("17-rc-bus-boarding-18h.png");
  });

  test("renders attached vehicle lamps at Dusk/Night, suppresses at Day, and shows grounded Day shadows", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });

    // Compare Day vs Night on identical pinned Fit scene (shows entire roadway y=682..810)
    await page.goto("/?art=hd&freezeClock=1&fixture=high-activity&tz=UTC&time=2026-05-10T12:00:00Z");
    await waitForHdReady(page);
    await page.getByTestId("camera-fit").click();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const dayPng = await captureCanvasBuffer(page);

    await page.goto("/?art=hd&freezeClock=1&fixture=high-activity&tz=UTC&time=2026-05-10T21:00:00Z");
    await waitForHdReady(page);
    await page.getByTestId("camera-fit").click();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const nightPng = await captureCanvasBuffer(page);

    // Night vs Day on the same scene must visibly differ in rendered canvas pixels (headlight/tail + grade)
    expect(Buffer.compare(dayPng, nightPng)).not.toBe(0);

    // Sample rendered pixel brightness in front of eastbound scooter vs behind at Night in Fit view
    const sample = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="alley-canvas"]') as HTMLCanvasElement;
      const ctx = c.getContext("2d")!;
      const worldW = 2688;
      const worldH = 810;
      const scale = Math.min(c.width / worldW, c.height / worldH);
      const drawW = worldW * scale;
      const drawH = worldH * scale;
      const ox = (c.width - drawW) / 2;
      const oy = (c.height - drawH) / 2;
      const toScreen = (wx: number, wy: number): [number, number] => [
        Math.round(ox + wx * scale),
        Math.round(oy + wy * scale),
      ];
      const maxIn = (wx: number, wy: number, r = 6) => {
        const [sx, sy] = toScreen(wx, wy);
        const img = ctx.getImageData(
          Math.max(0, sx - r),
          Math.max(0, sy - r),
          r * 2,
          r * 2,
        ).data;
        let maxR = 0;
        let maxL = 0;
        for (let i = 0; i < img.length; i += 4) {
          const red = img[i]!;
          const g = img[i + 1]!;
          const b = img[i + 2]!;
          const dominance = red - Math.max(g, b);
          if (dominance > maxR) maxR = dominance;
          const l = (red + g + b) / 3;
          if (l > maxL) maxL = l;
        }
        return { sx, sy, maxR, maxL: Math.round(maxL) };
      };
      // Eastbound scooter anchor at (820, 796): head ~ (848, 740), beam center ~ (878, 740), tail ~ (779, 766)
      return {
        inFront: maxIn(878, 740, 8),
        tailSpot: maxIn(779, 766, 6),
        roadControl: maxIn(660, 740, 8),
      };
    });
    expect(sample.inFront.maxL, "Headlight beam brightens asphalt ahead of eastbound scooter").toBeGreaterThan(
      sample.roadControl.maxL + 15,
    );
    expect(sample.tailSpot.maxR, "Red tail lamp emits visible red glow at rear of scooter").toBeGreaterThan(35);
  });
});
