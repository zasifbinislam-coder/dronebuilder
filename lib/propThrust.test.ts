import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { staticCoeffs, predictFullThrottle, PHYSICS_MAX_D } from "./propThrust";
import { MDB } from "./motors";
import { buildSpecIndex, matchSpec } from "./motorJoin";
import type { SpecRow } from "./motorSpecs";

describe("staticCoeffs", () => {
  it("returns the grid values at grid sizes", () => { const c = staticCoeffs(5); expect(c.ct).toBeCloseTo(0.1254, 4); expect(c.cp).toBeCloseTo(0.0742, 4); });
  it("interpolates between sizes", () => { const a = staticCoeffs(5), b = staticCoeffs(6), m = staticCoeffs(5.5); expect(m.ct).toBeGreaterThanOrEqual(Math.min(a.ct, b.ct)); expect(m.ct).toBeLessThanOrEqual(Math.max(a.ct, b.ct)); });
  it("clamps outside the measured sizes", () => { expect(staticCoeffs(0.5)).toEqual(staticCoeffs(1)); expect(staticCoeffs(80)).toEqual(staticCoeffs(40)); });
});

describe("predictFullThrottle", () => {
  const base = { S: 6, kv: 1855, D: 5.1, rm: 0.05 };
  const p = predictFullThrottle(base);
  it("gives a plausible 5 inch 6S thrust, current and a loaded RPM below no-load", () => {
    expect(p.thrustG).toBeGreaterThan(1400); expect(p.thrustG).toBeLessThan(2000);
    expect(p.amps).toBeGreaterThan(25); expect(p.amps).toBeLessThan(55);
    expect(p.rpm).toBeLessThan(1855 * 3.7 * 6); expect(p.rpm).toBeGreaterThan(0.6 * 1855 * 3.7 * 6);
  });
  it("more cells gives more thrust and current", () => { const q = predictFullThrottle({ ...base, S: 8 }); expect(q.thrustG).toBeGreaterThan(p.thrustG); expect(q.amps).toBeGreaterThan(p.amps); });
  it("more winding resistance gives less thrust and less current", () => { const q = predictFullThrottle({ ...base, rm: 0.12 }); expect(q.thrustG).toBeLessThan(p.thrustG); expect(q.amps).toBeLessThan(p.amps); });
  it("a bigger prop on the same motor draws more current", () => expect(predictFullThrottle({ ...base, D: 6 }).amps).toBeGreaterThan(p.amps));
  it("returns zeros for nonsense input", () => {
    expect(predictFullThrottle({ ...base, kv: 0 })).toEqual({ thrustG: 0, amps: 0, rpm: 0 });
    expect(predictFullThrottle({ ...base, rm: 0 })).toEqual({ thrustG: 0, amps: 0, rpm: 0 });
    expect(predictFullThrottle({ ...base, S: 0 })).toEqual({ thrustG: 0, amps: 0, rpm: 0 });
  });
});

describe("against the published bench tests (motors with a known winding resistance)", () => {
  const idx = buildSpecIndex((JSON.parse(readFileSync(new URL("../data/motor-specs.json", import.meta.url), "utf8")) as { items: SpecRow[] }).items);
  const rows = MDB.flatMap((t) => {
    const kv = t.m.match(/KV\s?(\d{2,5})/i) ?? t.m.match(/\((\d{2,5})\s?KV\)/i) ?? t.m.match(/(\d{2,5})KV/i);
    const spec = kv ? matchSpec(idx, t.m, +kv[1]) : null;
    return kv && spec?.ir && t.max[0] ? [{ t, kv: +kv[1], rm: spec.ir / 1000 }] : [];
  });
  const ratio = (r: (typeof rows)[number]) => predictFullThrottle({ S: r.t.S, kv: r.kv, D: r.t.d, rm: r.rm }).thrustG / r.t.max[0]!;

  it("has enough published rows to compare", () => expect(rows.length).toBeGreaterThanOrEqual(12));
  it(`predicts thrust within -25% to +30% for the 5 inch props it is offered for (up to ${PHYSICS_MAX_D}")`, () => {
    const small = rows.filter((r) => r.t.d <= PHYSICS_MAX_D);
    expect(small.length).toBeGreaterThanOrEqual(4);
    for (const r of small) expect(ratio(r), `${r.t.m} ${r.t.prop}`).toBeGreaterThan(0.75), expect(ratio(r), `${r.t.m} ${r.t.prop}`).toBeLessThan(1.3);
  });
  it("is known to over-predict large props, which is why the builder does not show it for them", () => {
    const big = rows.filter((r) => r.t.d >= 12);
    expect(big.length).toBeGreaterThanOrEqual(5);
    expect(big.filter((r) => ratio(r) > 1.3).length).toBeGreaterThanOrEqual(Math.ceil(big.length * 0.7));
  });
});
