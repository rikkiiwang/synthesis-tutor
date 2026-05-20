import { test, expect } from "@playwright/test";

/**
 * Scripted-tutor flow on iPad landscape (1194x834, set in playwright.config).
 * Confirms the lesson actually runs: the rail shows the first step's prompt
 * and a choice answer advances it.
 */
test.describe("scripted tutor — iPad landscape", () => {
  test("first prompt renders and a choice answer advances the lesson", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();

    const prompt = page.getByTestId("tutor-prompt");
    await expect(prompt).toBeVisible();
    // hook_story — the Mia/Leo chocolate-bar question.
    await expect(prompt).toContainText("chocolate bar");

    // Answer it; hook_story advances regardless to hook_setup.
    await page.getByRole("button", { name: "Mia ate more" }).click();
    await expect(prompt).toContainText("fraction blocks");

    await page.screenshot({
      path: "test-results/scripted-tutor-ipad-landscape.png",
      fullPage: false,
    });
  });
});
