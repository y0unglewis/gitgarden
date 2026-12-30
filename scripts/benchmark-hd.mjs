import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";

const URL_BASE = process.env.GITHEM_BENCH_URL || "http://127.0.0.1:3000";
const RUNS_RAW = Number.parseInt(process.env.GITHEM_BENCH_RUNS || "2", 10);
const DEFAULT_RUNS = Number.isFinite(RUNS_RAW) && RUNS_RAW > 0 ? RUNS_RAW : 2;
const FILTER_LABELS = process.env.GITHEM_BENCH_FILTER
  ? process.env.GITHEM_BENCH_FILTER.split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  : null;
const RUN_COLD_LOAD = FILTER_LABELS === null || process.env.GITHEM_BENCH_COLD === "1";
const WARMUP_MS = 1000;
const MEASURE_MS = 3000;

function dirBytes(dirPath) {
  let total = 0;
  for (const name of fs.readdirSync(dirPath)) {
    const full = path.join(dirPath, name);
    if (full.endsWith(".png")) total += fs.statSync(full).size;
  }
  return total;
}

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return sorted[idx];
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

async function benchPass(browser, label, query, viewport, dpr = 1) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(`${URL_BASE}/${query}`);
  await page.locator('[data-testid="alley-canvas"][data-ready="true"]').waitFor({ timeout: 20_000 });

  const metrics = await page.evaluate(
    async ({ warmupMs, measureMs }) => {
      const canvas = document.querySelector('[data-testid="alley-canvas"]');
      const readRenderFrames = () => Number(canvas?.getAttribute("data-render-frames") || "0");
      const readRenderMs = () => Number(canvas?.getAttribute("data-last-render-ms") || "0");

      // Warm-up period so JIT, static caches, and texture uploads settle
      const warmStart = performance.now();
      await new Promise((resolve) => {
        const waitWarm = (now) => {
          if (now - warmStart >= warmupMs) resolve(undefined);
          else requestAnimationFrame(waitWarm);
        };
        requestAnimationFrame(waitWarm);
      });

      const startTime = performance.now();
      let lastRaf = startTime;
      let lastRenderTime = startTime;
      let lastRenderCount = readRenderFrames();
      const startRenderCount = lastRenderCount;

      const rafIntervals = [];
      const renderIntervals = [];
      const renderExecTimes = [];
      let rafCount = 0;
      let skippedRafFrames = 0;

      await new Promise((resolve) => {
        const tick = (now) => {
          rafIntervals.push(now - lastRaf);
          lastRaf = now;
          rafCount++;

          const currentRenderCount = readRenderFrames();
          if (currentRenderCount > lastRenderCount) {
            renderIntervals.push(now - lastRenderTime);
            renderExecTimes.push(readRenderMs());
            lastRenderTime = now;
            lastRenderCount = currentRenderCount;
          } else {
            skippedRafFrames++;
          }

          if (now - startTime >= measureMs) resolve(undefined);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

      const totalSec = (performance.now() - startTime) / 1000;
      const renderedFrames = lastRenderCount - startRenderCount;
      const mem = performance.memory
        ? Math.round((performance.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10
        : null;

      return {
        world: `${canvas?.getAttribute("data-world-width")}x${canvas?.getAttribute("data-world-height")}`,
        backingCanvas: `${canvas?.width}x${canvas?.height}`,
        durationSec: totalSec,
        rafCount,
        renderedFrames,
        skippedRafFrames,
        rafIntervals,
        renderIntervals,
        renderExecTimes,
        usedHeapMB: mem,
      };
    },
    { warmupMs: WARMUP_MS, measureMs: MEASURE_MS },
  );

  await ctx.close();

  const rafFps = round1(metrics.rafCount / Math.max(0.001, metrics.durationSec));
  const actualRenderFps = round1(metrics.renderedFrames / Math.max(0.001, metrics.durationSec));
  const renderExecMean =
    metrics.renderExecTimes.length > 0
      ? metrics.renderExecTimes.reduce((a, b) => a + b, 0) / metrics.renderExecTimes.length
      : 0;
  const droppedFramesOver40ms = metrics.renderIntervals.filter((v) => v > 40).length;

  return {
    label,
    world: metrics.world,
    backingCanvas: metrics.backingCanvas,
    durationSec: round2(metrics.durationSec),
    rafFps,
    rafIntervalP50Ms: round2(percentile(metrics.rafIntervals, 0.5)),
    rafIntervalP95Ms: round2(percentile(metrics.rafIntervals, 0.95)),
    actualRenderFps,
    renderIntervalP50Ms: round2(percentile(metrics.renderIntervals, 0.5)),
    renderIntervalP95Ms: round2(percentile(metrics.renderIntervals, 0.95)),
    renderExecMeanMs: round2(renderExecMean),
    renderExecP50Ms: round2(percentile(metrics.renderExecTimes, 0.5)),
    renderExecP95Ms: round2(percentile(metrics.renderExecTimes, 0.95)),
    skippedRafFrames: metrics.skippedRafFrames,
    droppedFramesOver40ms,
    usedHeapMB: metrics.usedHeapMB,
  };
}

async function benchModeRepeated(browser, label, query, viewport, dpr = 1, runs = 2) {
  const passes = [];
  for (let i = 0; i < runs; i++) {
    passes.push(await benchPass(browser, `${label}#${i + 1}`, query, viewport, dpr));
  }
  const avg = (key) =>
    round2(passes.reduce((sum, p) => sum + (p[key] ?? 0), 0) / passes.length);
  const med = (key) => round2(median(passes.map((p) => p[key] ?? 0)));
  return {
    label,
    world: passes[0].world,
    backingCanvas: passes[0].backingCanvas,
    runs,
    rafFps: round1(avg("rafFps")),
    rafIntervalP50Ms: avg("rafIntervalP50Ms"),
    rafIntervalP95Ms: avg("rafIntervalP95Ms"),
    actualRenderFps: round1(avg("actualRenderFps")),
    actualRenderFpsMedian: round1(med("actualRenderFps")),
    renderIntervalP50Ms: avg("renderIntervalP50Ms"),
    renderIntervalP50MsMedian: med("renderIntervalP50Ms"),
    renderIntervalP95Ms: avg("renderIntervalP95Ms"),
    renderIntervalP95MsMedian: med("renderIntervalP95Ms"),
    renderExecMeanMs: avg("renderExecMeanMs"),
    renderExecP50Ms: avg("renderExecP50Ms"),
    renderExecP50MsMedian: med("renderExecP50Ms"),
    renderExecP95Ms: avg("renderExecP95Ms"),
    renderExecP95MsMedian: med("renderExecP95Ms"),
    skippedRafFrames: round1(avg("skippedRafFrames")),
    skippedRafFramesMedian: round1(med("skippedRafFrames")),
    droppedFramesOver40ms: round1(avg("droppedFramesOver40ms")),
    droppedFramesOver40msMedian: round1(med("droppedFramesOver40ms")),
    usedHeapMB: passes[0].usedHeapMB !== null ? round1(avg("usedHeapMB")) : null,
    passes: passes.map((p) => ({
      actualRenderFps: p.actualRenderFps,
      renderIntervalP95Ms: p.renderIntervalP95Ms,
      renderExecP95Ms: p.renderExecP95Ms,
      droppedFramesOver40ms: p.droppedFramesOver40ms,
      skippedRafFrames: p.skippedRafFrames,
    })),
  };
}

async function measureColdLoad(browser, label, query, expectedPrefix, forbiddenPrefix) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const t0 = Date.now();
  await page.goto(`${URL_BASE}/${query}`);
  await page.locator('[data-testid="alley-canvas"][data-ready="true"]').waitFor({ timeout: 20_000 });
  const readyMs = Date.now() - t0;

  const stats = await page.evaluate(
    ({ exp, forb }) => {
      const entries = performance.getEntriesByType("resource");
      const pngs = entries.filter((e) => e.name.includes(".png"));
      const expected = pngs.filter((e) => e.name.includes(exp));
      const leaked = pngs.filter((e) => e.name.includes(forb));
      const transferBytes = expected.reduce((s, e) => s + (e.transferSize || e.encodedBodySize || 0), 0);
      const maxLoadMs = expected.reduce((m, e) => Math.max(m, e.duration || 0), 0);
      return {
        sheetCount: expected.length,
        leakedCrossRendererSheets: leaked.length,
        transferBytes,
        transferKB: Math.round((transferBytes / 1024) * 10) / 10,
        maxSheetDurationMs: Math.round(maxLoadMs * 10) / 10,
      };
    },
    { exp: expectedPrefix, forb: forbiddenPrefix },
  );
  await ctx.close();
  return { label, readyMs, ...stats };
}

async function main() {
  const legacyBytes = dirBytes(path.resolve(process.cwd(), "public/assets/alley-v1"));
  const hdBytes = dirBytes(path.resolve(process.cwd(), "public/assets/hd-v1"));
  const cpus = os.cpus();
  console.log(
    JSON.stringify(
      {
        urlBase: URL_BASE,
        warmupMs: WARMUP_MS,
        measureMs: MEASURE_MS,
        runs: DEFAULT_RUNS,
        host: {
          cpuModel: cpus[0]?.model || "unknown",
          logicalCores: cpus.length,
          platform: os.platform(),
          release: os.release(),
        },
        assets: {
          legacyBytes,
          legacyKB: round1(legacyBytes / 1024),
          hdBytes,
          hdKB: round1(hdBytes / 1024),
        },
      },
      null,
      2,
    ),
  );

  const browser = await chromium.launch({
    args: ["--enable-precise-memory-info"],
  });
  try {
    const coldLoad = RUN_COLD_LOAD
      ? [
          await measureColdLoad(
            browser,
            "hd-default-cold-load",
            "?fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC",
            "/assets/hd-v1/",
            "/assets/alley-v1/",
          ),
          await measureColdLoad(
            browser,
            "legacy-fallback-cold-load",
            "?art=legacy&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC",
            "/assets/alley-v1/",
            "/assets/hd-v1/",
          ),
        ]
      : [];

    const allConfigs = [
      ["legacy-desktop-1x-dusk", "?art=legacy&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC", { width: 1366, height: 768 }, 1],
      ["hd-desktop-1x-dusk", "?art=hd&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC", { width: 1366, height: 768 }, 1],
      ["hd-desktop-1x-night", "?art=hd&fixture=high-activity&time=2026-05-10T22:00:00Z&tz=UTC", { width: 1366, height: 768 }, 1],
      ["legacy-desktop-1x-day", "?art=legacy&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC", { width: 1366, height: 768 }, 1],
      ["hd-desktop-1x-day", "?art=hd&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC", { width: 1366, height: 768 }, 1],
      ["legacy-mobile-2x-dusk", "?art=legacy&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC", { width: 375, height: 812 }, 2],
      ["hd-mobile-2x-dusk", "?art=hd&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC", { width: 375, height: 812 }, 2],
      ["hd-mobile-2x-night", "?art=hd&fixture=high-activity&time=2026-05-10T22:00:00Z&tz=UTC", { width: 375, height: 812 }, 2],
      ["legacy-mobile-2x-day", "?art=legacy&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC", { width: 375, height: 812 }, 2],
      ["hd-mobile-2x-day", "?art=hd&fixture=high-activity&time=2026-05-10T12:00:00Z&tz=UTC", { width: 375, height: 812 }, 2],
    ];
    const configs = FILTER_LABELS
      ? allConfigs.filter(([label]) => FILTER_LABELS.includes(label))
      : allConfigs;
    const results = [];
    for (const [label, query, viewport, dpr] of configs) {
      results.push(await benchModeRepeated(browser, label, query, viewport, dpr, DEFAULT_RUNS));
    }
    console.log(JSON.stringify({ coldLoad, benchmarks: results }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
