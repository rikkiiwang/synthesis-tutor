import { test, expect } from "@playwright/test";

/**
 * After the student picks "Show me harder fractions" on the celebration
 * screen, the right panel must unlock for free play — the lock badge
 * disappears, the tray blocks become tappable, and any of the workspace
 * actions (split/combine/reset) can be invoked. Locks in the fix for
 * "the panel on the right is yours" promise from CelebrationChoice.
 */
test.describe("celebration — free play unlock on 'more'", () => {
  test("tapping the 'more' option unlocks the right-panel workspace", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click(); // dismiss the 'A Story' card

    // Admin-jump directly to celebration.
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-celebration").click();
    await page.getByTestId("stage-card").click(); // dismiss the celebration card

    // Pre-tap state: workspace is locked, lock badge is visible, tray
    // is disabled.
    await expect(page.getByTestId("fraction-world")).toHaveAttribute(
      "data-workspace-state",
      "locked",
    );
    await expect(page.getByTestId("tray-block-1")).toBeDisabled();

    // Tap "more" → free play unlocks the right panel.
    await page.getByTestId("celebration-option-more").click();

    await expect(page.getByTestId("fraction-world")).toHaveAttribute(
      "data-workspace-state",
      "active",
    );
    await expect(page.getByTestId("tray-block-1")).toBeEnabled();
    await expect(page.getByTestId("tray-block-4")).toBeEnabled();
    // Lock badge is gone.
    await expect(page.locator("text=Answer in the panel")).toHaveCount(0);
  });
});
