import { describe, it, expect } from "vitest";
import { emptyWorkspace, TRAY_BLOCK_TYPES } from "@/lib/fraction-world/model";
import { workspaceReducer } from "@/lib/fraction-world/reducer";

const HALF = TRAY_BLOCK_TYPES.find((t) => t.denominator === 2)!;
const QUARTER = TRAY_BLOCK_TYPES.find((t) => t.denominator === 4)!;

describe("workspaceReducer — placement", () => {
  it("clones a fresh block into the stage and keeps the tray reusable", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, { type: "place_in_stage", blockType: HALF });
    s = workspaceReducer(s, { type: "place_in_stage", blockType: HALF });
    const stage = s.blocks.filter((b) => b.zone === "stage");
    expect(stage).toHaveLength(2);
    expect(stage[0].id).not.toBe(stage[1].id);
  });

  it("places blocks into the chosen comparison lane", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, {
      type: "place_in_comparison",
      blockType: HALF,
      lane: "a",
    });
    s = workspaceReducer(s, {
      type: "place_in_comparison",
      blockType: QUARTER,
      lane: "b",
    });
    expect(s.blocks.find((b) => b.lane === "a")?.denominator).toBe(2);
    expect(s.blocks.find((b) => b.lane === "b")?.denominator).toBe(4);
  });
});

describe("workspaceReducer — drag positioning", () => {
  it("records x on the placed stage block when supplied", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, {
      type: "place_in_stage",
      blockType: HALF,
      x: 0.3,
    });
    expect(s.blocks[0].x).toBeCloseTo(0.3);
  });

  it("place_in_stage without x leaves x undefined (left-flush fallback)", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, { type: "place_in_stage", blockType: HALF });
    expect(s.blocks[0].x).toBeUndefined();
  });

  it("move_in_stage repositions an existing stage block", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, {
      type: "place_in_stage",
      blockType: HALF,
      x: 0.1,
    });
    const id = s.blocks[0].id;
    s = workspaceReducer(s, {
      type: "move_in_stage",
      blockId: id,
      x: 0.42,
      row: 0,
    });
    expect(s.blocks[0].x).toBeCloseTo(0.42);
  });

  it("move_in_stage is a no-op for blocks not in the stage", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, {
      type: "place_in_comparison",
      blockType: HALF,
      lane: "a",
    });
    const id = s.blocks[0].id;
    s = workspaceReducer(s, {
      type: "move_in_stage",
      blockId: id,
      x: 0.5,
      row: 0,
    });
    expect(s.blocks[0].x).toBeUndefined();
  });
});

describe("workspaceReducer — split", () => {
  it("splits a selected 1/2 into two 1/4 blocks in place", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, { type: "place_in_stage", blockType: HALF });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[0].id });
    s = workspaceReducer(s, { type: "split" });
    expect(s.blocks).toHaveLength(2);
    expect(s.blocks.every((b) => b.denominator === 4 && b.zone === "stage")).toBe(
      true,
    );
  });

  it("places split children flush at the parent's row + position", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, {
      type: "place_in_stage",
      blockType: HALF,
      x: 0.25,
      row: 1,
    });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[0].id });
    s = workspaceReducer(s, { type: "split" });
    expect(s.blocks).toHaveLength(2);
    const [c1, c2] = s.blocks;
    // Both on parent's row.
    expect(c1.row).toBe(1);
    expect(c2.row).toBe(1);
    // child[0] at parent's x; child[1] flush to its right (parent half-width).
    expect(c1.x).toBeCloseTo(0.25);
    expect(c2.x).toBeCloseTo(0.5); // 0.25 + 1/4
  });
});

describe("workspaceReducer — combine", () => {
  it("combines two selected equal 1/4 blocks into one 1/2", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, { type: "place_in_stage", blockType: QUARTER });
    s = workspaceReducer(s, { type: "place_in_stage", blockType: QUARTER });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[0].id });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[1].id });
    s = workspaceReducer(s, { type: "combine" });
    expect(s.blocks).toHaveLength(1);
    expect(s.blocks[0]).toMatchObject({ numerator: 1, denominator: 2 });
  });

  it("combined block inherits the leftmost parent's x and shared row", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, {
      type: "place_in_stage",
      blockType: QUARTER,
      x: 0.25,
      row: 1,
    });
    s = workspaceReducer(s, {
      type: "place_in_stage",
      blockType: QUARTER,
      x: 0.5,
      row: 1,
    });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[0].id });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[1].id });
    s = workspaceReducer(s, { type: "combine" });
    expect(s.blocks).toHaveLength(1);
    expect(s.blocks[0].x).toBeCloseTo(0.25);
    expect(s.blocks[0].row).toBe(1);
  });

  it("is a no-op when the two selected blocks are in different zones", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, { type: "place_in_stage", blockType: QUARTER });
    s = workspaceReducer(s, {
      type: "place_in_comparison",
      blockType: QUARTER,
      lane: "a",
    });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[0].id });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[1].id });
    const before = s.blocks.length;
    s = workspaceReducer(s, { type: "combine" });
    expect(s.blocks).toHaveLength(before);
  });

  it("is a no-op when the selected blocks are unequal", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, { type: "place_in_stage", blockType: QUARTER });
    s = workspaceReducer(s, { type: "place_in_stage", blockType: HALF });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[0].id });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[1].id });
    s = workspaceReducer(s, { type: "combine" });
    expect(s.blocks).toHaveLength(2);
  });

  it("is a no-op when positioned stage blocks live on different rows", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, {
      type: "place_in_stage",
      blockType: QUARTER,
      x: 0,
      row: 0,
    });
    s = workspaceReducer(s, {
      type: "place_in_stage",
      blockType: QUARTER,
      x: 0,
      row: 1,
    });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[0].id });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[1].id });
    s = workspaceReducer(s, { type: "combine" });
    expect(s.blocks).toHaveLength(2);
  });

  it("is a no-op when positioned stage blocks are not adjacent", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, {
      type: "place_in_stage",
      blockType: QUARTER,
      x: 0,
      row: 0,
    });
    s = workspaceReducer(s, {
      type: "place_in_stage",
      blockType: QUARTER,
      x: 0.6, // not flush against the first
      row: 0,
    });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[0].id });
    s = workspaceReducer(s, { type: "select", blockId: s.blocks[1].id });
    s = workspaceReducer(s, { type: "combine" });
    expect(s.blocks).toHaveLength(2);
  });
});

describe("workspaceReducer — undo", () => {
  it("removes the most-recently-placed block", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, { type: "place_in_stage", blockType: HALF });
    s = workspaceReducer(s, { type: "place_in_stage", blockType: QUARTER });
    expect(s.blocks).toHaveLength(2);
    s = workspaceReducer(s, { type: "undo" });
    expect(s.blocks).toHaveLength(1);
    expect(s.blocks[0].denominator).toBe(2);
  });

  it("is a no-op on an empty workspace", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, { type: "undo" });
    expect(s.blocks).toHaveLength(0);
  });
});

describe("workspaceReducer — select & reset", () => {
  it("toggles selection", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, { type: "place_in_stage", blockType: HALF });
    const id = s.blocks[0].id;
    s = workspaceReducer(s, { type: "select", blockId: id });
    expect(s.blocks[0].selected).toBe(true);
    s = workspaceReducer(s, { type: "select", blockId: id });
    expect(s.blocks[0].selected).toBe(false);
  });

  it("reset clears all blocks", () => {
    let s = emptyWorkspace();
    s = workspaceReducer(s, { type: "place_in_stage", blockType: HALF });
    s = workspaceReducer(s, { type: "reset" });
    expect(s.blocks).toHaveLength(0);
  });
});
