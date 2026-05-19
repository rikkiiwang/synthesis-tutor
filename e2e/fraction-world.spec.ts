import { test, expect } from "@playwright/test";

/**
 * The Fraction World manipulative renders on iPad landscape (1194x834).
 */
test.describe("fraction world — iPad landscape", () => {
  test("the manipulative tray and zones render", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByTestId("fraction-world")).toBeVisible();
    await expect(page.getByTestId("tray")).toBeVisible();
    await expect(page.getByTestId("fraction-stage")).toBeVisible();
    await expect(page.getByTestId("comparison-lane-a")).toBeVisible();
    await expect(page.getByTestId("comparison-lane-b")).toBeVisible();

    // Place a 1/2 block into the stage.
    await page.getByTestId("tray-block-2").click();
    await page.getByTestId("fraction-stage").click();
    await expect(
      page.getByTestId("fraction-stage").getByTestId("ws-block"),
    ).toHaveCount(1);

    await page.screenshot({
      path: "test-results/fraction-world-ipad-landscape.png",
      fullPage: false,
    });
  });
});
