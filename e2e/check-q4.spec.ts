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

    // Switch the rail to admin mode and jump to the check chapter.
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-check").click();

    // check_q1: numeric input expects 3.
    await page.getByLabel("Numeric answer").fill("3");
    await page.getByRole("button", { name: "Submit" }).click();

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

    // check_q5: fraction equivalent to 5/6. Enter 10/12 (correct).
    await page.getByLabel("Numerator").fill("10");
    await page.getByLabel("Denominator").fill("12");
    await page.getByRole("button", { name: "Submit" }).click();

    // q1 correct + q3 correct + q4 correct + q5 correct = 4/5 → celebration.
    // If check_q4's correct workspace state were not actually scored, the
    // total would be 3/5 and the lesson would route to remediation instead.
    await expect(page.getByTestId("tutor-prompt")).toContainText("You did it");
  });
});
