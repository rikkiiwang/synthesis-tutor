import { test, expect } from "@playwright/test";

/**
 * End-to-end walk of `check_q4` — the workspace check that exercises both
 * `place_in_stage` and `place_in_comparison`. Navigates via the rail's
 * admin mode, plays the earlier check questions, arranges the proof in the
 * comparison lanes, and submits the one-shot workspace check.
 */
test.describe("check_q4 — iPad landscape end-to-end", () => {
  test("admin-nav to the check chapter, walk to check_q4, arrange and submit", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();

    // Switch the rail to admin mode and jump to the check chapter. Each
    // chapter cross pops a tap-to-continue StageCard; dismiss it.
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-check").click();
    await page.getByTestId("stage-card").click();

    // check_q1: numeric input via the on-rail NumberPad (replaces the
    // native input — no iOS keyboard).
    await page.getByTestId("numpad-key-3").click();
    await page.getByTestId("numpad-key-ok").click();

    // check_q2: multi-choice — submit empty (any submission advances).
    await page.getByRole("button", { name: "Submit" }).click();

    // check_q3: true/false — pick True.
    await page.getByRole("button", { name: "True" }).click();

    // check_q4: workspace_only check. Arrange the proof — 1/2 in lane A,
    // four 1/8 in lane B — then Submit.
    await expect(page.getByTestId("workspace-submit")).toBeVisible();

    await page.getByTestId("tray-block-2").click();
    await page.getByTestId("place-comparison-lane-a").click();
    for (let i = 0; i < 4; i += 1) {
      await page.getByTestId("tray-block-8").click();
      await page.getByTestId("place-comparison-lane-b").click();
    }

    await page.screenshot({
      path: "test-results/check-q4-arranged.png",
      fullPage: false,
    });

    await page.getByTestId("workspace-submit").click();

    // check_q5: fraction equivalent to 5/6. Enter 10/12 via the NumberPad
    // (numerator field is active by default; tap denominator to switch).
    await page.getByTestId("numpad-key-1").click();
    await page.getByTestId("numpad-key-0").click();
    await page.getByTestId("numpad-den").click();
    await page.getByTestId("numpad-key-1").click();
    await page.getByTestId("numpad-key-2").click();
    await page.getByTestId("numpad-key-ok").click();

    // q1 correct + q3 correct + q4 correct + q5 correct = 4/5 → celebration.
    // If check_q4's correct workspace state were not actually scored, the
    // total would be 3/5 and the lesson would route to remediation instead.
    await expect(page.getByTestId("tutor-prompt")).toContainText("You did it");
  });
});
