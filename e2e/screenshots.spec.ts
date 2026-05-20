import { test, expect } from "@playwright/test";

/**
 * Screenshot-only spec — captures the new chalkboard look, the per-
 * denominator palette, the workspace state indicators, and the
 * NumberPad / StageCard, for inclusion in the README and slide deck.
 *
 * Skipped via `--grep-invert "screenshots"` in CI runs; meant to be run
 * manually when designs change.
 */
test.describe("screenshots — chalkboard look", () => {
  test("hook + new chapter ribbon", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();
    await expect(page.getByTestId("scripted-tutor")).toBeVisible();
    await page.screenshot({
      path: "test-results/look-hook.png",
      fullPage: false,
    });
  });

  test("exploration — full chalkboard + per-denominator tray + drag-placed bars", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-exploration").click();
    await page.getByTestId("stage-card").click();

    const tray = page.getByTestId("tray-block-2");
    const stage = page.getByTestId("fraction-stage");
    const tbox = (await tray.boundingBox())!;
    const sbox = (await stage.boundingBox())!;
    async function drag(from: number, toFrac: number, row: number) {
      await page.mouse.move(from + 10, tbox.y + tbox.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        sbox.x + sbox.width * toFrac,
        sbox.y + 30 + row * 44,
        { steps: 4 },
      );
      await page.mouse.up();
    }
    // Drag a 1/2, then a 1/4, then a 1/8 on different rows.
    await drag(tbox.x, 0.15, 0);
    const t14 = (await page.getByTestId("tray-block-4").boundingBox())!;
    await drag(t14.x, 0.5, 0);
    const t18 = (await page.getByTestId("tray-block-8").boundingBox())!;
    await drag(t18.x, 0.55, 1);
    const t1 = (await page.getByTestId("tray-block-1").boundingBox())!;
    await drag(t1.x, 0.0, 2);

    await page.screenshot({
      path: "test-results/look-exploration.png",
      fullPage: false,
    });
  });

  test("check_q1 — NumberPad on the rail (no iOS keyboard)", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-check").click();
    await page.getByTestId("stage-card").click();
    await expect(page.getByTestId("number-pad")).toBeVisible();
    // Type a partial answer so the display reads non-empty.
    await page.getByTestId("numpad-key-1").click();
    await page.getByTestId("numpad-key-2").click();
    await page.screenshot({
      path: "test-results/look-numpad.png",
      fullPage: false,
    });
  });

  test("workspace-locked state — translucent chalk-dust + lock badge", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();
    // hook_story has no workspace actions enabled, so the world is locked.
    await page.screenshot({
      path: "test-results/look-locked.png",
      fullPage: false,
    });
  });
});
