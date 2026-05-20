import { test, expect } from "@playwright/test";

/**
 * The Fraction World manipulative renders on iPad landscape (1194x834).
 * This is a render smoke test — placement is gated by the current step's
 * enabled actions and is exercised by the unit tests and the Task 8 e2e.
 */
test.describe("fraction world — iPad landscape", () => {
  test("the manipulative renders; zones surface as steps activate them", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();

    // Always-on chrome: world, tray, actions row.
    await expect(page.getByTestId("fraction-world")).toBeVisible();
    await expect(page.getByTestId("tray")).toBeVisible();
    await expect(page.getByTestId("actions")).toBeVisible();
    // Initial step (hook_story) is locked — Stage is the playground
    // fallback; the comparison lanes only surface on steps that use them.
    await expect(page.getByTestId("fraction-stage")).toBeVisible();
    expect(await page.getByTestId("comparison-lane-a").count()).toBe(0);

    // Admin-jump to formal_q1: only place_in_comparison is enabled.
    // Now the lanes appear and the Stage drops out of the tree.
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-formal").click();
    const card = page.getByTestId("stage-card");
    if (await card.isVisible().catch(() => false)) await card.click();
    await expect(page.getByTestId("comparison-lane-a")).toBeVisible();
    await expect(page.getByTestId("comparison-lane-b")).toBeVisible();
    expect(await page.getByTestId("fraction-stage").count()).toBe(0);

    await page.screenshot({
      path: "test-results/fraction-world-ipad-landscape.png",
      fullPage: false,
    });
  });
});
