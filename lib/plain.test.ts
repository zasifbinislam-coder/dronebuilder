import { describe, it, expect } from "vitest";
import { weightLike, liftFeel, plainHints } from "./plain";
import { advance, batteryPct, clock, enduranceMin, FRESH } from "./flight";
import { summaryMetrics } from "./buildSummary";
import { compute } from "./engine";
import { DEFAULT_INPUT } from "./types";
const R = (o = {}) => compute({ ...DEFAULT_INPUT, ...o }) as any;

describe("plain words", () => {
  it("compares weights with everyday things", () => {
    expect(weightLike(648)).toBe("about 3 phones"); expect(weightLike(58)).toBe("about an egg"); expect(weightLike(54000)).toBe("about a bag of cement"); expect(weightLike(25)).toBe("about 5 coins");
  });
  it("describes lift from too weak to very fast", () => { expect(liftFeel(0.9)).toMatch(/too heavy/); expect(liftFeel(2.2)).toMatch(/carrying/); expect(liftFeel(7)).toMatch(/very fast/); });
  it("has one line per headline number, for any build", () => {
    for (const val of [1.22, 5, 32]) { const r = R({ val }), h = plainHints(r); expect(h).toHaveLength(summaryMetrics(r).length); expect(h.join()).not.toMatch(/NaN|undefined/); }
  });
});
describe("test flight", () => {
  it("lasts exactly the engine's hover time and lands at 20%", () => {
    for (const val of [1.22, 5, 32]) {
      const r = R({ val }); let f = FRESH; for (let i = 0; i < 2000; i++) f = advance(f, r, "hover", 0.016);
      expect(f.left).toBe(0); expect(f.minutes).toBeCloseTo(r.ft, 5); expect(batteryPct(f)).toBe(20);
    }
  });
  it("is shorter at full throttle", () => { const r = R(); expect(enduranceMin(r, "full")).toBeLessThan(enduranceMin(r, "hover")); expect(enduranceMin(r, "full")).toBeGreaterThan(0); });
  it("uses the same battery share for hover as the engine", () => { const r = R(); expect((r.ah * 0.8 / r.Ih) * 60).toBeCloseTo(r.ft, 5); });
  it("shows time as minutes and seconds", () => { expect(clock(10.8)).toBe("10:48"); expect(clock(0.999)).toBe("1:00"); });
});
