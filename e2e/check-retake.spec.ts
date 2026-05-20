import { test, expect } from "@playwright/test";

/**
 * Failing the check chapter below the 4/5 bar must pop the
 * RetakeCheckCard overlay, NOT reroute to the formal chapter or end
 * the lesson with a "needs-review" outcome. Dismissing the overlay
 * drops the student at check_q1 with a fresh score.
 */
test.describe("check chapter — retake on fail", () => {
  test("a 0/5 run shows the retake card and routes back to check_q1", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click(); // dismiss the 'A Story' card

    // Admin-jump to the check chapter.
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-check").click();
    await page.getByTestId("stage-card").click(); // dismiss the 'Show what you know' card

    // check_q1 — numeric_input, expects 3. Submit a wrong value.
    await expect(page.getByTestId("question-counter")).toHaveText("Step 1 of 5");
    await page.getByTestId("numpad-key-0").click();
    await page.getByTestId("numpad-key-ok").click();

    // Per-question feedback flashes "Not this time" briefly, then clears.
    await expect(page.getByTestId("check-feedback-card")).toHaveAttribute(
      "data-correct",
      "false",
    );
    await expect(page.getByTestId("check-feedback-card")).toHaveCount(0, {
      timeout: 3000,
    });

    // check_q2 — multi_choice. Submit empty (wrong).
    await expect(page.getByTestId("question-counter")).toHaveText("Step 2 of 5");
    await page.locator('button:has-text("Submit")').click();

    // check_q3 — choice. Pick "False" (3/4 = 9/12 is actually true).
    await expect(page.getByTestId("question-counter")).toHaveText("Step 3 of 5");
    await page.locator('button:has-text("False")').click();

    // check_q4 — workspace_only check. Submit without arranging anything.
    await expect(page.getByTestId("workspace-submit")).toBeVisible();
    await page.getByTestId("workspace-submit").click();

    // check_q5 — fraction_input. Submit 1/7 (wrong; expects equivalent to 5/6).
    // NumberPad starts focused on the numerator; clicking numpad-den
    // switches focus before the denominator digit is entered.
    await page.getByTestId("numpad-key-1").click();
    await page.getByTestId("numpad-den").click();
    await page.getByTestId("numpad-key-7").click();
    await page.getByTestId("numpad-key-ok").click();

    // Retake card pops, NOT the celebration screen.
    await expect(page.getByTestId("retake-check-card")).toBeVisible();
    await expect(page.getByTestId("retake-check-card")).toContainText(
      "Almost there",
    );

    // Tap to dismiss; underneath, the engine is already on check_q1.
    await page.getByTestId("retake-check-card").click();
    await expect(page.getByTestId("retake-check-card")).toHaveCount(0);
    await expect(page.getByTestId("question-counter")).toHaveText("Step 1 of 5");
  });
});
