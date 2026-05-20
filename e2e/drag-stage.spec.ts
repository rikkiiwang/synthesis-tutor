import { test, expect } from "@playwright/test";

/**
 * Exercise the new pointer-event drag on the Stage: drag a 1/2 from the
 * tray to a centered-ish drop point, then a 1/4 to a different point, and
 * verify each lands snapped to the LCM grid (not at the same x).
 *
 * The test is intentionally a real pointer interaction (pointerdown +
 * mousemove + pointerup) rather than the synthetic two-tap click path,
 * because that's what we want to ship.
 */
test.describe("FractionWorld — drag placement on the Stage", () => {
  test("drag 1/2 then 1/4, both land at distinct snapped x positions", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();

    // Admin-jump straight into the Explore chapter (first step is
    // explore_free_play, which has place_in_stage enabled).
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-exploration").click();
    // Each chapter cross pops a tap-to-continue StageCard.
    await page.getByTestId("stage-card").click();

    // Should now be in explore_free_play, which has place_in_stage enabled.
    const tray12 = page.getByTestId("tray-block-2");
    const tray14 = page.getByTestId("tray-block-4");
    const stage = page.getByTestId("fraction-stage");

    await expect(tray12).toBeEnabled();
    await expect(stage).toBeVisible();

    const stageBox = await stage.boundingBox();
    if (!stageBox) throw new Error("stage has no bounding box");

    // Helper — true pointerdown→move→up sequence via CDP-backed mouse API.
    async function dragTo(
      from: { x: number; y: number },
      to: { x: number; y: number },
    ) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      // Two intermediate moves so the threshold (5px) is exceeded and the
      // ghost mounts before release.
      await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, {
        steps: 3,
      });
      await page.mouse.move(to.x, to.y, { steps: 3 });
      await page.mouse.up();
    }

    const t12Box = await tray12.boundingBox();
    const t14Box = await tray14.boundingBox();
    if (!t12Box || !t14Box) throw new Error("tray block has no bounding box");

    // Drag 1/2 to ~25% across the stage (left-of-center).
    await dragTo(
      { x: t12Box.x + t12Box.width / 2, y: t12Box.y + t12Box.height / 2 },
      { x: stageBox.x + stageBox.width * 0.25, y: stageBox.y + stageBox.height / 2 },
    );

    // Drag 1/4 to ~75% across the stage (right-of-center).
    await dragTo(
      { x: t14Box.x + t14Box.width / 2, y: t14Box.y + t14Box.height / 2 },
      { x: stageBox.x + stageBox.width * 0.75, y: stageBox.y + stageBox.height / 2 },
    );

    // Both bars should be in the Stage.
    const bars = stage.getByTestId("ws-block");
    await expect(bars).toHaveCount(2);

    // Their left-edge x positions should differ and both should be snapped
    // to the grid (multiples of 1/12 once the 1/2+1/4 are placed → lcm 12).
    const lefts = await bars.evaluateAll((nodes) =>
      nodes.map((n) => (n as HTMLElement).style.left),
    );
    // Both should be present and parseable.
    const numeric = lefts.map((s) => parseFloat(s));
    expect(numeric.every((n) => Number.isFinite(n))).toBe(true);
    expect(numeric[0]).not.toBe(numeric[1]);

    // Each snapped value should be close to a multiple of (100/12)% within
    // a generous tolerance for getBoundingClientRect rounding.
    const STEP = 100 / 12;
    for (const v of numeric) {
      const nearest = Math.round(v / STEP) * STEP;
      expect(Math.abs(v - nearest)).toBeLessThan(0.5);
    }

    // Capture the result for visual inspection.
    await page.screenshot({
      path: "test-results/drag-stage-two-bars.png",
      clip: {
        x: stageBox.x - 16,
        y: stageBox.y - 60,
        width: stageBox.width + 32,
        height: stageBox.height + 100,
      },
    });
  });

  test("dropping where a bar already lives bumps the new bar to the next row", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-exploration").click();
    // Each chapter cross pops a tap-to-continue StageCard.
    await page.getByTestId("stage-card").click();

    const tray12 = page.getByTestId("tray-block-2");
    const stage = page.getByTestId("fraction-stage");
    const stageBox = (await stage.boundingBox())!;
    const t12Box = (await tray12.boundingBox())!;

    async function dragTo(
      from: { x: number; y: number },
      to: { x: number; y: number },
    ) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, {
        steps: 3,
      });
      await page.mouse.move(to.x, to.y, { steps: 3 });
      await page.mouse.up();
    }

    // Three 1/2 bars dropped at the SAME spot. The first lands; the next
    // two must bump to subsequent rows to avoid overlap.
    const target = {
      x: stageBox.x + stageBox.width * 0.25,
      y: stageBox.y + 40,
    };
    for (let i = 0; i < 3; i += 1) {
      await dragTo(
        { x: t12Box.x + t12Box.width / 2, y: t12Box.y + t12Box.height / 2 },
        target,
      );
    }

    const bars = stage.getByTestId("ws-block");
    await expect(bars).toHaveCount(3);

    // Each bar should have a distinct `top` style — i.e. a distinct row.
    const tops = await bars.evaluateAll((nodes) =>
      nodes.map((n) => (n as HTMLElement).style.top),
    );
    const uniqueTops = new Set(tops);
    expect(uniqueTops.size).toBe(3);

    // And no two bars overlap in 2D (we already know they share x because
    // the target was identical, so distinct rows is sufficient).
    await page.screenshot({
      path: "test-results/drag-stage-stacks-into-rows.png",
      clip: {
        x: stageBox.x - 16,
        y: stageBox.y - 60,
        width: stageBox.width + 32,
        height: stageBox.height + 100,
      },
    });
  });

  test("filling row 0 forces the next bar onto row 1", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-exploration").click();
    // Each chapter cross pops a tap-to-continue StageCard.
    await page.getByTestId("stage-card").click();

    const tray12 = page.getByTestId("tray-block-2");
    const tray14 = page.getByTestId("tray-block-4");
    const stage = page.getByTestId("fraction-stage");
    const stageBox = (await stage.boundingBox())!;
    const t12Box = (await tray12.boundingBox())!;
    const t14Box = (await tray14.boundingBox())!;

    async function dragTo(
      from: { x: number; y: number },
      to: { x: number; y: number },
    ) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, {
        steps: 3,
      });
      await page.mouse.move(to.x, to.y, { steps: 3 });
      await page.mouse.up();
    }

    // Two 1/2 bars on row 0: one to the far left, one to the far right.
    await dragTo(
      { x: t12Box.x + t12Box.width / 2, y: t12Box.y + t12Box.height / 2 },
      { x: stageBox.x + stageBox.width * 0.2, y: stageBox.y + 40 },
    );
    await dragTo(
      { x: t12Box.x + t12Box.width / 2, y: t12Box.y + t12Box.height / 2 },
      { x: stageBox.x + stageBox.width * 0.8, y: stageBox.y + 40 },
    );

    // Row 0 is now fully covered ([0, 1/2] ∪ [1/2, 1]). Drop a 1/4 aimed
    // at row 0 — it must bump to row 1.
    await dragTo(
      { x: t14Box.x + t14Box.width / 2, y: t14Box.y + t14Box.height / 2 },
      { x: stageBox.x + stageBox.width * 0.5, y: stageBox.y + 40 },
    );

    const bars = stage.getByTestId("ws-block");
    await expect(bars).toHaveCount(3);

    const tops = await bars.evaluateAll((nodes) =>
      nodes.map((n) => parseFloat((n as HTMLElement).style.top || "0")),
    );
    tops.sort((a, b) => a - b);
    // First two share row 0 → same top. Third is on row 1 → strictly greater.
    expect(tops[0]).toBeCloseTo(tops[1], 1);
    expect(tops[2]).toBeGreaterThan(tops[1] + 20);

    await page.screenshot({
      path: "test-results/drag-stage-fills-row-then-overflows.png",
      clip: {
        x: stageBox.x - 16,
        y: stageBox.y - 60,
        width: stageBox.width + 32,
        height: stageBox.height + 100,
      },
    });
  });

  test("repositioning a placed stage bar snaps and does not overlap a neighbor", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("stage-card").click();
    await page.getByTestId("mode-toggle").click();
    await page.getByTestId("chapter-menu-toggle").click();
    await page.getByTestId("chapter-exploration").click();
    // Each chapter cross pops a tap-to-continue StageCard.
    await page.getByTestId("stage-card").click();

    const tray18 = page.getByTestId("tray-block-8");
    const stage = page.getByTestId("fraction-stage");
    const stageBox = (await stage.boundingBox())!;
    const t18Box = (await tray18.boundingBox())!;

    async function dragTo(
      from: { x: number; y: number },
      to: { x: number; y: number },
    ) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, {
        steps: 3,
      });
      await page.mouse.move(to.x, to.y, { steps: 3 });
      await page.mouse.up();
    }

    // Place two 1/8 bars far apart.
    await dragTo(
      { x: t18Box.x + t18Box.width / 2, y: t18Box.y + t18Box.height / 2 },
      { x: stageBox.x + stageBox.width * 0.2, y: stageBox.y + stageBox.height / 2 },
    );
    await dragTo(
      { x: t18Box.x + t18Box.width / 2, y: t18Box.y + t18Box.height / 2 },
      { x: stageBox.x + stageBox.width * 0.8, y: stageBox.y + stageBox.height / 2 },
    );

    const bars = stage.getByTestId("ws-block");
    await expect(bars).toHaveCount(2);

    // Grab the leftmost one and drag it right, just past the second one.
    const positions = await bars.evaluateAll((els) =>
      els.map((e) => {
        const r = (e as HTMLElement).getBoundingClientRect();
        return { left: r.left, width: r.width, top: r.top, height: r.height };
      }),
    );
    positions.sort((a, b) => a.left - b.left);
    const first = positions[0];
    await dragTo(
      { x: first.left + first.width / 2, y: first.top + first.height / 2 },
      { x: stageBox.x + stageBox.width * 0.9, y: stageBox.y + stageBox.height / 2 },
    );

    // Read final positions. With multi-row stacking, bars on different
    // rows are allowed to share x ranges — what we forbid is two bars
    // overlapping in 2D. So we compare each pair using both bounds.
    const finalPositions = await bars.evaluateAll((els) =>
      els.map((e) => {
        const r = (e as HTMLElement).getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      }),
    );
    for (let i = 0; i < finalPositions.length; i += 1) {
      for (let j = i + 1; j < finalPositions.length; j += 1) {
        const a = finalPositions[i];
        const b = finalPositions[j];
        const xOverlap = a.left < b.right - 0.5 && b.left < a.right - 0.5;
        const yOverlap = a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        expect(xOverlap && yOverlap).toBe(false);
      }
    }

    await page.screenshot({
      path: "test-results/drag-stage-reposition.png",
      clip: {
        x: stageBox.x - 16,
        y: stageBox.y - 60,
        width: stageBox.width + 32,
        height: stageBox.height + 100,
      },
    });
  });
});
