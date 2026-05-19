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
