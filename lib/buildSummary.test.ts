import { describe, it, expect } from "vitest";
import { summaryMetrics } from "./buildSummary";
import { compute } from "./engine";
import { DEFAULT_INPUT, type BuildInput } from "./types";

const R = (o: Partial<BuildInput> = {}) => compute({ ...DEFAULT_INPUT, ...o }) as any;

describe("summaryMetrics", () => {
  it("returns the four headline numbers in order", () => {
    expect(summaryMetrics(R()).map((m) => m.label)).toEqual(["Weight", "Thrust-to-weight", "Hover", "Peak current"]);
  });
  it("never shows NaN, undefined or Infinity, for any size or motor count", () => {
    for (const val of [1.22, 3, 5, 10, 22, 32, 40]) for (const N of [4, 6, 8])
      for (const m of summaryMetrics(R({ val, N }))) expect(m.value).not.toMatch(/NaN|undefined|Infinity/);
  });
  it("states the weight in grams from the build result", () => {
    const r = R({ val: 32, N: 6 });
    expect(summaryMetrics(r)[0].value).toBe(`${Math.round(r.AUW)} g`);
  });
});
