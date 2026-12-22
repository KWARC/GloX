import { describe, expect, it } from "vitest";
import {
  clampRightPercent,
  DEFAULT_RIGHT_PERCENT,
  MAX_RIGHT_PERCENT,
  MIN_RIGHT_PERCENT,
  parseSplitPercent,
  percentFromPointer,
  splitWidths,
} from "@/lib/modulePanelSplit";

describe("clampRightPercent", () => {
  it("keeps a value inside the allowed range", () => {
    expect(clampRightPercent(50)).toBe(50);
    expect(clampRightPercent(MIN_RIGHT_PERCENT - 10)).toBe(MIN_RIGHT_PERCENT);
    expect(clampRightPercent(MAX_RIGHT_PERCENT + 10)).toBe(MAX_RIGHT_PERCENT);
  });

  it("falls back to the default for a non-finite value", () => {
    expect(clampRightPercent(Number.NaN)).toBe(DEFAULT_RIGHT_PERCENT);
    expect(clampRightPercent(Number.POSITIVE_INFINITY)).toBe(DEFAULT_RIGHT_PERCENT);
  });
});

describe("parseSplitPercent", () => {
  it("returns the default when nothing is stored", () => {
    expect(parseSplitPercent(null)).toBe(DEFAULT_RIGHT_PERCENT);
    expect(parseSplitPercent("")).toBe(DEFAULT_RIGHT_PERCENT);
  });

  it("reads a stored percentage and clamps it", () => {
    expect(parseSplitPercent("55")).toBe(55);
    expect(parseSplitPercent("95")).toBe(MAX_RIGHT_PERCENT);
  });

  it("ignores malformed storage", () => {
    expect(parseSplitPercent("wide")).toBe(DEFAULT_RIGHT_PERCENT);
    expect(parseSplitPercent("{}")).toBe(DEFAULT_RIGHT_PERCENT);
  });
});

describe("percentFromPointer", () => {
  it("puts the divider where the pointer is", () => {
    // Container spans 0..1000; a pointer at 600 leaves 400px for the right panel.
    expect(
      percentFromPointer({ containerLeft: 0, containerWidth: 1000, pointerX: 600 }),
    ).toBe(40);
  });

  it("accounts for a container that does not start at zero", () => {
    expect(
      percentFromPointer({ containerLeft: 200, containerWidth: 1000, pointerX: 700 }),
    ).toBe(50);
  });

  it("clamps a drag past either edge", () => {
    expect(
      percentFromPointer({ containerLeft: 0, containerWidth: 1000, pointerX: 990 }),
    ).toBe(MIN_RIGHT_PERCENT);
    expect(
      percentFromPointer({ containerLeft: 0, containerWidth: 1000, pointerX: 100 }),
    ).toBe(MAX_RIGHT_PERCENT);
  });

  it("returns the default for an unmeasured container", () => {
    expect(
      percentFromPointer({ containerLeft: 0, containerWidth: 0, pointerX: 100 }),
    ).toBe(DEFAULT_RIGHT_PERCENT);
  });
});

describe("splitWidths", () => {
  it("splits the measured width by the percentage", () => {
    expect(splitWidths(1000, 40)).toEqual({ left: 600, right: 400 });
  });

  it("never lets the panels exceed or fall short of the container", () => {
    for (const percent of [MIN_RIGHT_PERCENT, 33, 50, MAX_RIGHT_PERCENT]) {
      const { left, right } = splitWidths(1237, percent);
      expect(left + right).toBe(1237);
      expect(left).toBeGreaterThan(0);
      expect(right).toBeGreaterThan(0);
    }
  });

  it("reports zero widths before the container is measured", () => {
    expect(splitWidths(0, 40)).toEqual({ left: 0, right: 0 });
  });
});
