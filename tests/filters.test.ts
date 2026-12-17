import { describe, expect, it } from "vitest";
import { inPriceRange } from "../lib/filters";

describe("inPriceRange", () => {
  it("puts each price in exactly one range", () => {
    expect(inPriceRange(0, "low")).toBe(true);
    expect(inPriceRange(30, "low")).toBe(true);
    expect(inPriceRange(30, "mid")).toBe(false);
    expect(inPriceRange(30.5, "mid")).toBe(true);
    expect(inPriceRange(100, "high")).toBe(true);
    expect(inPriceRange(101, "top")).toBe(true);
    expect(inPriceRange(101, "high")).toBe(false);
  });

  it("keeps places without a price and ignores an empty filter", () => {
    expect(inPriceRange(null, "top")).toBe(true);
    expect(inPriceRange(45, null)).toBe(true);
  });
});
