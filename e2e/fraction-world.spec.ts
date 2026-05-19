import { test, expect } from "@playwright/test";

/**
 * The Fraction World manipulative renders on iPad landscape (1194x834).
 * This is a render smoke test — placement is gated by the current step's
 * enabled actions and is exercised by the unit tests and the Task 8 e2e.
 */
test.describe("fraction world — iPad landscape", () => {
  test("the manipulative tray, actions, and zones render", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByTestId("fraction-world")).toBeVisible();
    await expect(page.getByTestId("tray")).toBeVisible();
    await expect(page.getByTestId("actions")).toBeVisible();
    await expect(page.getByTestId("fraction-stage")).toBeVisible();
    await expect(page.getByTestId("comparison-lane-a")).toBeVisible();
    await expect(page.getByTestId("comparison-lane-b")).toBeVisible();

    await page.screenshot({
      path: "test-results/fraction-world-ipad-landscape.png",
      fullPage: false,
    });
  });
});
