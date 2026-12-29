import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const URL_BASE = "http://127.0.0.1:3000";

function dirBytes(dirPath) {
  let total = 0;
  for (const name of fs.readdirSync(dirPath)) {
    const full = path.join(dirPath, name);
    if (full.endsWith(".png")) total += fs.statSync(full).size;
  }
  return total;
}

async function benchMode(browser, label, query, viewport, dpr = 1) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(`${URL_BASE}/${query}`);
  await page.locator('[data-testid="alley-canvas"][data-ready="true"]').waitFor({ timeout: 20_000 });

  const metrics = await page.evaluate(async () => {
    const canvas = document.querySelector('[data-testid="alley-canvas"]');
    const deltas = [];
    let last = performance.now();
    await new Promise((resolve) => {
      let count = 0;
      const tick = (now) => {
        deltas.push(now - last);
        last = now;
        count++;
        if (count >= 90) resolve(undefined);
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const sorted = [...deltas].sort((a, b) => a - b);
    const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length;
    const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? mean;
    const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / (1024 * 1024) * 10) / 10 : null;
    return {
      world: `${canvas?.getAttribute("data-world-width")}x${canvas?.getAttribute("data-world-height")}`,
      backingCanvas: `${canvas?.width}x${canvas?.height}`,
      meanMs: Math.round(mean * 100) / 100,
      p95Ms: Math.round(p95 * 100) / 100,
      fps: Math.round((1000 / Math.max(1, mean)) * 10) / 10,
      usedHeapMB: mem,
    };
  });

  await ctx.close();
  return { label, ...metrics };
}

async function main() {
  const legacyBytes = dirBytes(path.resolve(process.cwd(), "public/assets/alley-v1"));
  const hdBytes = dirBytes(path.resolve(process.cwd(), "public/assets/hd-v1"));
  console.log(
    JSON.stringify(
      {
        assets: {
          legacyBytes,
          legacyKB: Math.round((legacyBytes / 1024) * 10) / 10,
          hdBytes,
          hdKB: Math.round((hdBytes / 1024) * 10) / 10,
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
    const results = [
      await benchMode(browser, "legacy-desktop-1x", "?fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC", { width: 1366, height: 768 }, 1),
      await benchMode(browser, "hd-desktop-1x", "?art=hd&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC", { width: 1366, height: 768 }, 1),
      await benchMode(browser, "legacy-mobile-2x", "?fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC", { width: 375, height: 812 }, 2),
      await benchMode(browser, "hd-mobile-2x", "?art=hd&fixture=high-activity&time=2026-05-10T17:30:00Z&tz=UTC", { width: 375, height: 812 }, 2),
    ];
    console.log(JSON.stringify({ benchmarks: results }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
