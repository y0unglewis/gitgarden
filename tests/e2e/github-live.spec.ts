import { expect, test, type Page } from "@playwright/test";

async function waitForCanvasReady(page: Page): Promise<void> {
  const canvas = page.getByTestId("alley-canvas");
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function captureCanvasPng(page: Page): Promise<Buffer> {
  const dataUrl = await page
    .getByTestId("alley-canvas")
    .evaluate((el: HTMLCanvasElement) => el.toDataURL("image/png"));
  return Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ""), "base64");
}

test.describe("GitHem Phase 2.0 - Live GitHub Integration (via real API handler)", () => {
  test("default demo mode switches to live user on Enter, removes Demo badge, hides Scenarios, and returns to demo", async ({ page }) => {
    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);

    await expect(page.getByTestId("demo-data-badge")).toBeVisible();
    await expect(page.getByTestId("toggle-fixtures-btn")).toBeVisible();

    const input = page.getByTestId("github-username-input");
    await input.fill("high-dev");
    await input.press("Enter");

    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-mode", "live");
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "high-dev");
    await expect(page.getByTestId("live-user-badge")).toContainText("@high-dev");
    await expect(page.getByTestId("demo-data-badge")).toHaveCount(0);
    await expect(page.getByTestId("toggle-fixtures-btn")).toHaveCount(0);
    expect(page.url()).toContain("user=high-dev");

    await page.getByTestId("toggle-summary-btn").click();
    await expect(page.getByTestId("summary-contribution-count")).toHaveText("72");
    await expect(page.getByTestId("summary-total-contributions")).toHaveText("640");
    await expect(page.getByTestId("summary-streak-count")).toHaveText("18d");

    await page.getByTestId("return-demo-btn").click();
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-mode", "demo");
    await expect(page.getByTestId("demo-data-badge")).toBeVisible();
    await expect(page.getByTestId("toggle-fixtures-btn")).toBeVisible();
    expect(page.url()).not.toContain("user=");
  });

  test("produces observable canvas visual difference between low and high contribution profiles", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC&user=low-dev");
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "low-dev");
    await waitForCanvasReady(page);
    const lowPng = await captureCanvasPng(page);

    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC&user=high-dev");
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "high-dev");
    await waitForCanvasReady(page);
    const highPng = await captureCanvasPng(page);

    expect(Buffer.compare(lowPng, highPng)).not.toBe(0);
  });

  test("supports direct ?user= deep link, reload persistence, profile switching, and browser back/forward", async ({ page }) => {
    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC&user=alice-dev");
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "alice-dev");
    await waitForCanvasReady(page);

    await page.reload();
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "alice-dev");
    await waitForCanvasReady(page);
    const aliceSeed = await page.getByTestId("alley-experience").getAttribute("data-scene-seed");

    const input = page.getByTestId("github-username-input");
    await input.fill("bob-dev");
    await input.press("Enter");
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "bob-dev");
    const bobSeed = await page.getByTestId("alley-experience").getAttribute("data-scene-seed");
    expect(bobSeed).not.toBe(aliceSeed);

    await page.goBack();
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "alice-dev");
    expect(await page.getByTestId("alley-experience").getAttribute("data-scene-seed")).toBe(aliceSeed);

    await page.goForward();
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "bob-dev");
  });

  test("prevents delayed out-of-order responses from overwriting newer username submissions", async ({ page }) => {
    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);

    const input = page.getByTestId("github-username-input");
    await input.fill("slow-dev");
    await input.press("Enter");
    await input.fill("fast-dev");
    await input.press("Enter");

    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "fast-dev");
    // Wait long enough for slow-dev (450ms) to have finished if not aborted/ignored
    await page.evaluate(() => new Promise((r) => setTimeout(r, 600)));
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "fast-dev");
    await expect(page.getByTestId("live-user-badge")).toContainText("@fast-dev");
  });

  test("handles zero-contribution profile honestly and displays friendly errors for invalid/missing/rate-limited/unavailable states", async ({ page }) => {
    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC");
    await waitForCanvasReady(page);
    const input = page.getByTestId("github-username-input");

    // Zero contributions -> valid live neighborhood, NOT demo/unavailable
    await input.fill("zero-dev");
    await input.press("Enter");
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "zero-dev");
    await expect(page.getByTestId("live-user-badge")).toContainText("@zero-dev");
    await expect(page.getByTestId("github-status-banner")).toContainText("no public contributions");

    // Return to demo so we verify failed lookup does not masquerade as the failed username
    await page.getByTestId("return-demo-btn").click();
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-mode", "demo");

    for (const [badUser, expectedFragment] of [
      ["bad--name", "letters, numbers"],
      ["notfound-dev", "could not be found"],
      ["ratelimit-dev", "rate limit"],
      ["error-dev", "unexpected response"],
      ["config-missing-dev", "not configured"],
    ] as const) {
      await input.fill(badUser);
      await input.press("Enter");
      await expect(page.getByTestId("github-status-banner")).toContainText(expectedFragment);
      await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-mode", "demo");
    }
  });

  test("remains responsive with zero horizontal overflow on 375x812 mobile in live mode", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?freezeClock=1&time=2026-05-10T12:00:00Z&tz=UTC&user=high-dev");
    await expect(page.getByTestId("alley-experience")).toHaveAttribute("data-active-user", "high-dev");
    await waitForCanvasReady(page);

    const overflow = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }));
    expect(overflow.scrollW).toBeLessThanOrEqual(overflow.innerW);
  });
});
