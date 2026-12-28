import { describe, it, expect } from "vitest";
import { awgMm, motorAngles, poseBetween, samePose, spinTarget, type Pose } from "./pose";

const pose = (n: number, o: Partial<Pose> = {}): Pose => ({ propMm: 127, wbMm: 220, angles: motorAngles(n), cells: 6, leadMm: 2, spin: 0, ...o });

describe("poseBetween", () => {
  it("starts at the old build and ends on exactly the new one", () => {
    const a = pose(4), b = pose(4, { propMm: 813, wbMm: 1265, cells: 12, spin: 360 });
    expect(poseBetween(a, b, 0).propMm).toBeCloseTo(127); expect(poseBetween(a, b, 1)).toBe(b);
    const mid = poseBetween(a, b, 0.3);
    expect(mid.propMm).toBeGreaterThan(127); expect(mid.propMm).toBeLessThan(813);
  });
  it("splits and closes arms by the shortest way, whatever the motor counts", () => {
    for (const [x, y] of [[4, 6], [6, 4], [4, 8], [8, 6]]) {
      const from = motorAngles(x), at0 = poseBetween(pose(x), pose(y), 0).angles;
      expect(at0).toHaveLength(Math.max(x, y));
      for (const v of at0) expect(Math.min(...from.map((f) => Math.abs(Math.sin((f - v) / 2))))).toBeLessThan(1e-9);
      const end = poseBetween(pose(x), pose(y), 0.999999).angles;
      at0.forEach((v, i) => expect(Math.abs(end[i] - v)).toBeLessThan(Math.PI / 2));
    }
  });
});
describe("samePose", () => {
  it("ignores blade rotation but not size, cells or arms", () => {
    expect(samePose(pose(4), pose(4, { spin: 90 }))).toBe(true);
    expect(samePose(pose(4), pose(6))).toBe(false); expect(samePose(pose(4), pose(4, { cells: 4 }))).toBe(false);
  });
});
describe("details", () => {
  it("rests the blades on a half turn, always moving forward", () => {
    for (const s of [0, 10, 180, 401.5]) { expect(spinTarget(s) % 180).toBe(0); expect(spinTarget(s) - s).toBeGreaterThanOrEqual(360); }
  });
  it("knows wire diameters", () => { expect(awgMm(12)).toBeCloseTo(2.05, 1); expect(awgMm("6-4")).toBeCloseTo(4.11, 1); expect(awgMm(undefined)).toBe(0); });
});
