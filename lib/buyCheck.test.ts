import { describe, it, expect } from "vitest";
import { buyChecks, checkSummary, type CheckItem } from "./buyCheck";

const item = (o: Partial<CheckItem> = {}): CheckItem => ({ name: "Part", match: "good", available: true, priced: true, ...o });

describe("buyChecks", () => {
  it("ignores parts that need no purchase", () => {
    expect(buyChecks([item({ included: true, priced: false, match: null })])).toEqual({ loose: [], soldOut: [], unpriced: [] });
  });
  it("flags nothing for a good, in-stock, priced part", () => {
    expect(buyChecks([item()])).toEqual({ loose: [], soldOut: [], unpriced: [] });
  });
  it("flags loose, sold-out and unpriced parts by name, in order", () => {
    const c = buyChecks([item({ name: "A", match: "loose" }), item({ name: "B", available: false }), item({ name: "C", match: null, priced: false }), item({ name: "D", match: "loose" })]);
    expect(c).toEqual({ loose: ["A", "D"], soldOut: ["B"], unpriced: ["C"] });
  });
  it("reports a loose and sold-out part in both lists", () => {
    const c = buyChecks([item({ name: "A", match: "loose", available: false })]);
    expect(c.loose).toEqual(["A"]); expect(c.soldOut).toEqual(["A"]);
  });
  it("does not call a part sold out when nothing was matched", () => {
    expect(buyChecks([item({ match: null, available: false, priced: true })]).soldOut).toEqual([]);
  });
  it("handles an empty list", () => {
    expect(checkSummary(buyChecks([]))).toBe("");
  });
});

describe("checkSummary", () => {
  it("joins the non-empty parts", () => {
    expect(checkSummary({ loose: ["a"], soldOut: ["b", "c"], unpriced: ["d", "e", "f"] })).toBe("1 loose match, 2 sold out, 3 without a price");
  });
  it("pluralises and skips zeros", () => {
    expect(checkSummary({ loose: ["a", "b"], soldOut: [], unpriced: [] })).toBe("2 loose matches");
    expect(checkSummary({ loose: [], soldOut: [], unpriced: ["a"] })).toBe("1 without a price");
  });
});
