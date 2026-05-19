import { describe, it, expect } from "vitest";
import {
  reduce,
  addFractions,
  fractionsEqual,
  parseFraction,
  zoneSum,
  laneSum,
  type FractionBlock,
} from "@/lib/fraction-world/model";

describe("rational arithmetic", () => {
  it("reduces fractions to lowest terms", () => {
    expect(reduce({ numerator: 2, denominator: 4 })).toEqual({
      numerator: 1,
      denominator: 2,
    });
  });

  it("adds fractions exactly — six 1/12 equal 1/2", () => {
    const sum = addFractions(Array(6).fill({ numerator: 1, denominator: 12 }));
    expect(fractionsEqual(sum, { numerator: 1, denominator: 2 })).toBe(true);
  });

  it("sums many like-denominator blocks without integer overflow", () => {
    // 22 x 1/10 = 11/5 — must stay exact (incremental reduction).
    const sum = addFractions(Array(22).fill({ numerator: 1, denominator: 10 }));
    expect(fractionsEqual(sum, { numerator: 11, denominator: 5 })).toBe(true);
  });

  it("adds 1/4 + 1/4 to exactly 1/2", () => {
    const sum = addFractions([
      { numerator: 1, denominator: 4 },
      { numerator: 1, denominator: 4 },
    ]);
    expect(fractionsEqual(sum, { numerator: 1, denominator: 2 })).toBe(true);
  });

  it("compares fractions by cross-multiplication", () => {
    expect(
      fractionsEqual({ numerator: 2, denominator: 4 }, { numerator: 1, denominator: 2 }),
    ).toBe(true);
    expect(
      fractionsEqual({ numerator: 1, denominator: 3 }, { numerator: 1, denominator: 2 }),
    ).toBe(false);
  });
});

describe("parseFraction", () => {
  it("parses a valid fraction string", () => {
    expect(parseFraction("3/4")).toEqual({ numerator: 3, denominator: 4 });
  });

  it("rejects invalid and zero-denominator input", () => {
    expect(parseFraction("abc")).toBeNull();
    expect(parseFraction("1/0")).toBeNull();
    expect(parseFraction("")).toBeNull();
  });
});

describe("zone and lane sums", () => {
  const blocks: FractionBlock[] = [
    { id: "1", numerator: 1, denominator: 4, label: "1/4", selected: false, zone: "stage" },
    { id: "2", numerator: 1, denominator: 4, label: "1/4", selected: false, zone: "stage" },
    { id: "3", numerator: 1, denominator: 2, label: "1/2", selected: false, zone: "comparison", lane: "a" },
    { id: "4", numerator: 1, denominator: 4, label: "1/4", selected: false, zone: "comparison", lane: "b" },
    { id: "5", numerator: 1, denominator: 4, label: "1/4", selected: false, zone: "comparison", lane: "b" },
  ];

  it("sums a zone exactly", () => {
    expect(fractionsEqual(zoneSum(blocks, "stage"), { numerator: 1, denominator: 2 })).toBe(true);
  });

  it("sums each comparison lane exactly", () => {
    expect(fractionsEqual(laneSum(blocks, "a"), { numerator: 1, denominator: 2 })).toBe(true);
    expect(fractionsEqual(laneSum(blocks, "b"), { numerator: 1, denominator: 2 })).toBe(true);
  });
});
