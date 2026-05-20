import { test, expect } from "@playwright/test";

/**
 * After splitting a stage bar, the two children must share the parent's
 * row and sit flush — no vertical stack, no gap. Locks in the fix for
 * the "split puts halves on different rows" bug.
 */
test.describe("FractionWorld — split layout", () => {
  test("splitting a whole keeps the two halves on the same row, flush", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-exploration").click();
    await page.getByTestId("stage-card").click();

    // Tap-place a 1 whole at the leftmost free slot.
    await page.getByTestId("tray-block-1").click();
    await page.getByTestId("place-fraction-stage").click();

    // Select it, then split.
    const bars = page.getByTestId("fraction-stage").getByTestId("ws-block");
    await expect(bars).toHaveCount(1);
    await bars.first().click();
    await page.getByTestId("action-split").click();

    await expect(bars).toHaveCount(2);
    // Place-bounce animation runs for 220ms; wait it out so the rects
    // we read aren't shrunken by the mid-animation scale(0.85).
    await page.waitForTimeout(280);

    const rects = await bars.evaluateAll((nodes) =>
      nodes.map((n) => {
        const r = (n as HTMLElement).getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top };
      }),
    );
    rects.sort((a, b) => a.left - b.left);

    // Same row.
    expect(Math.abs(rects[0].top - rects[1].top)).toBeLessThan(1);
    // Flush: child[1].left ≈ child[0].right (within 1px slack).
    expect(Math.abs(rects[1].left - rects[0].right)).toBeLessThan(1);
  });
});
