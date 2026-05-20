import { test, expect } from "@playwright/test";

/**
 * Repro: user reports that on explore_notice_halves, Continue lights up
 * no matter what is placed. Place a clearly-not-satisfying single 1/4
 * and assert Continue stays DISABLED.
 */
test.describe("repro — Continue always-on on explore_notice_halves", () => {
  test("a single 1/4 on stage must NOT satisfy when target is 1/2", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();

    // Admin-jump into Explore, advance to explore_notice_halves.
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-exploration").click();
    const card = page.getByTestId("stage-card");
    if (await card.isVisible().catch(() => false)) await card.click();

    // Step 1: explore_free_play — drop a 1 whole, advance.
    await page.getByTestId("tray-block-1").click();
    await page.getByTestId("place-fraction-stage").click();
    const cont = page.getByTestId("workspace-continue");
    await expect(cont).toBeEnabled();
    await cont.click();

    // Step 2: explore_notice_halves — target is 1/2. Workspace is reset.
    await expect(page.getByTestId("workspace-pending")).toBeVisible();
    // Initially: nothing placed → Continue MUST be disabled.
    await expect(page.getByTestId("workspace-continue")).toBeDisabled();

    // Place a single 1/4. Row 0 sum = 1/4; target is 1/2.
    await page.getByTestId("tray-block-4").click();
    await page.getByTestId("place-fraction-stage").click();
    // 1/4 alone does NOT equal 1/2 — Continue must STAY disabled.
    await expect(page.getByTestId("workspace-continue")).toBeDisabled();

    // Add a second 1/4 — now stage sums to 1/2 and Continue should light up.
    await page.getByTestId("tray-block-4").click();
    await page.getByTestId("place-fraction-stage").click();
    await expect(page.getByTestId("workspace-continue")).toBeEnabled();
  });

  test("a 1 whole on stage must NOT satisfy when target is 1/2", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-exploration").click();
    const card = page.getByTestId("stage-card");
    if (await card.isVisible().catch(() => false)) await card.click();

    // Advance through explore_free_play to land on explore_notice_halves.
    await page.getByTestId("tray-block-1").click();
    await page.getByTestId("place-fraction-stage").click();
    await page.getByTestId("workspace-continue").click();
    await expect(page.getByTestId("workspace-pending")).toBeVisible();

    // Place a 1 whole. The whole bar is bigger than 1/2 — must NOT satisfy.
    await page.getByTestId("tray-block-1").click();
    await page.getByTestId("place-fraction-stage").click();
    const disabled = await page
      .getByTestId("workspace-continue")
      .evaluate((b) => (b as HTMLButtonElement).disabled);
    console.log("[REPRO] After placing 1 whole, Continue disabled =", disabled);
    await expect(page.getByTestId("workspace-continue")).toBeDisabled();
  });
});
