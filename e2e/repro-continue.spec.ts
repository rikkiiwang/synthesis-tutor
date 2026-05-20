import { test, expect } from "@playwright/test";

/**
 * Repro: explore_free_play → drop a 1-whole → click Continue.
 * Currently the user reports Continue is stuck. This spec captures
 * the visible state at each step so the failure mode is unambiguous.
 */
test.describe("repro — Continue from explore_free_play", () => {
  test("walk hook → explore → place 1 whole → Continue should advance", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();
    // Snap of the very first state.
    await page.screenshot({
      path: "test-results/repro-1-initial.png",
      fullPage: false,
    });

    // Admin-jump straight into Explore (avoids walking hook prompts).
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-exploration").click();
    // Dismiss the StageCard if present.
    const card = page.getByTestId("stage-card");
    if (await card.isVisible().catch(() => false)) {
      await card.click();
    }
    await page.screenshot({
      path: "test-results/repro-2-explore-start.png",
      fullPage: false,
    });

    // Drop a "1 whole" via the tap-place path (most deterministic).
    await page.getByTestId("tray-block-1").click();
    await page.getByTestId("place-fraction-stage").click();
    await page.screenshot({
      path: "test-results/repro-3-after-place.png",
      fullPage: false,
    });

    // Inspect the Continue button state. The expected step is
    // `workspace_only`, validator: stage sums to 1/1.
    const cont = page.getByTestId("workspace-continue");
    const disabled = await cont.evaluate(
      (b) => (b as HTMLButtonElement).disabled,
    );
    console.log("[REPRO] Continue disabled =", disabled);
    // We expect Continue to be enabled now.
    await expect(cont).toBeEnabled();

    await cont.click();
    await page.screenshot({
      path: "test-results/repro-4-after-continue.png",
      fullPage: false,
    });

    // After advancing, the prompt should change away from "Here are your
    // fraction blocks." (explore_free_play) to the next step.
    const promptText = await page.getByTestId("tutor-prompt").textContent();
    console.log("[REPRO] new prompt:", promptText);
    expect(promptText).not.toContain("Here are your fraction blocks");
  });
});
