import { test, expect } from "@playwright/test";

/**
 * iPad-landscape layout guarantees for the app shell.
 *
 * Runs at the 1194x834 viewport configured in playwright.config.ts. These
 * are the concrete, automated acceptance checks for KR1 / Task 2 — a manual
 * screenshot does not substitute for them.
 */
test.describe("app shell — iPad landscape layout", () => {
  test("two-pane layout: rail proportion, full-width fill, no vertical scroll", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();

    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();
    const vw = viewport!.width;

    const rail = page.getByTestId("tutor-rail");
    const world = page.getByTestId("fraction-world");
    await expect(rail).toBeVisible();
    await expect(world).toBeVisible();

    const railBox = await rail.boundingBox();
    const worldBox = await world.boundingBox();
    expect(railBox).not.toBeNull();
    expect(worldBox).not.toBeNull();

    // Tutor Rail occupies 25-32% of viewport width (architecture.md: 25-30%).
    const railPct = (railBox!.width / vw) * 100;
    expect(railPct).toBeGreaterThanOrEqual(25);
    expect(railPct).toBeLessThanOrEqual(32);

    // Fraction World fills the remaining width (panes cover the viewport).
    expect(railBox!.width + worldBox!.width).toBeGreaterThanOrEqual(vw - 2);

    // No vertical page scroll at the iPad-landscape viewport.
    const noVerticalScroll = await page.evaluate(
      () => document.body.scrollHeight <= window.innerHeight,
    );
    expect(noVerticalScroll).toBe(true);

    // Visual evidence artifact.
    await page.screenshot({
      path: "test-results/app-shell-ipad-landscape.png",
      fullPage: false,
    });
  });
});
