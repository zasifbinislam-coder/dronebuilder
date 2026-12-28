import { describe, it, expect } from "vitest";
import { RULERS, toPos, fromPos, minorTicks } from "./ruler";

describe("ruler", () => {
  it("puts the ends of every ruler at 0 and 1000", () => {
    for (const r of Object.values(RULERS)) { expect(toPos(r, r.min)).toBe(0); expect(toPos(r, r.max)).toBe(1000); }
  });
  it("keeps values outside the ruler at its ends", () => {
    expect(toPos(RULERS.prop, 0.1)).toBe(0); expect(toPos(RULERS.prop, 500)).toBe(1000);
  });
  it("comes back to about the same value", () => {
    for (const v of [2, 5, 10, 32]) expect(Math.abs(fromPos(RULERS.prop, toPos(RULERS.prop, v)) - v) / v).toBeLessThan(0.02);
  });
  it("never leaves the range and gives whole cells", () => {
    for (const [k, r] of Object.entries(RULERS)) for (let p = 0; p <= 1000; p += 50) {
      const v = fromPos(r, p);
      expect(v).toBeGreaterThanOrEqual(r.min); expect(v).toBeLessThanOrEqual(r.max);
      if (k === "cells") expect(Number.isInteger(v)).toBe(true);
    }
  });
  it("draws labels and small ticks only inside the range", () => {
    for (const r of Object.values(RULERS)) for (const v of [...r.ticks.map((t) => t[0]), ...minorTicks(r)]) {
      expect(v).toBeGreaterThanOrEqual(r.min); expect(v).toBeLessThanOrEqual(r.max);
    }
  });
});
