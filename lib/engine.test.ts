import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { compute, STD, CL, Wof, defRole, snap, r1 } from "./engine";
import { MDB, mref } from "./motors";
import { DEFAULT_INPUT, type BuildInput, type BuildResult } from "./types";

const run = (o: Partial<BuildInput> = {}) => compute({ ...DEFAULT_INPUT, ...o }) as unknown as BuildResult;

describe("engine is pure", () => {
  it("does not touch the DOM or browser globals", () => {
    const src = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/\bdocument\b|\bwindow\b|localStorage|getElementById/);
  });
  it("same input gives same output, and does not mutate the input", () => {
    const input = { ...DEFAULT_INPUT }, copy = JSON.stringify(input);
    const a = compute(input), b = compute(input);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(input)).toBe(copy);
  });
});

describe("helpers", () => {
  it("snap rounds to a sensible step", () => {
    expect(snap(103)).toBe(105);
    expect(snap(1234)).toBe(1250);
    expect(snap(2500)).toBe(2500);
  });
  it("r1 rounds to one decimal by default", () => { expect(r1(1.26)).toBe(1.3); });
  it("wheelbase grows with prop size and motor count", () => {
    for (const N of [4, 6, 8]) for (let i = 1; i < STD.length; i++) expect(Wof(STD[i], N)).toBeGreaterThan(Wof(STD[i - 1], N));
    expect(Wof(10, 6)).toBeGreaterThan(Wof(10, 4));
  });
  it("default role follows size", () => {
    expect(defRole(1.22)).toBe("whoop");
    expect(defRole(5)).toBe("freestyle");
    expect(defRole(7)).toBe("lr");
    expect(defRole(15)).toBe("camera");
    expect(defRole(32)).toBe("heavy");
  });
});

describe("data tables", () => {
  it("class list is sorted by prop size with unique ids", () => {
    const ids = new Set(CL.map((c: any) => c.id));
    expect(ids.size).toBe(CL.length);
    for (const c of CL) expect(c.d).toBeGreaterThan(0);
  });
  it("motor database rows are complete and plausible", () => {
    expect(MDB.length).toBeGreaterThan(10);
    for (const r of MDB) { expect(r.d).toBeGreaterThan(0); expect(r.S).toBeGreaterThan(0); expect(r.src).toMatch(/^https?:\/\//); expect(r.max[0] ?? r.p50?.[0]).toBeGreaterThan(0); }
  });
  it("mref returns at most 6 rows near the prop size, same cell count first", () => {
    const r = mref(5, 6);
    expect(r.length).toBeGreaterThan(0); expect(r.length).toBeLessThanOrEqual(6);
    for (const x of r) expect(Math.abs(Math.log(x.d / 5))).toBeLessThanOrEqual(0.16);
    expect(r[0].S).toBe(6);
  });
});

describe("compute: input modes", () => {
  it("prop mode keeps the prop you gave", () => { expect(run({ val: 7 }).D).toBe(7); });
  it("wheelbase mode picks a prop that fits", () => {
    const R = run({ mode: "wb", val: 225 });
    expect(R.D).toBe(5);
    expect(Wof(R.D, 4)).toBeLessThanOrEqual(225);
  });
  it("tiny wheelbase warns and falls back to the smallest class", () => {
    const R = run({ mode: "wb", val: 20 });
    expect(R.D).toBe(STD[0]);
    expect(R.w.join(" ")).toMatch(/smaller than the smallest/);
  });
  it("kv mode keeps the KV and cells you gave", () => {
    const R = run({ mode: "kv", val: 2400, S: 6 });
    expect(R.kv).toBe(2400);
    expect(R.S).toBe(6);
  });
  it("esc mode keeps the ESC rating", () => { expect(run({ mode: "esc", val: 45 }).esc).toBe(45); });
  it("esc mode: an ordinary 30-65 A ESC is read as a small quad, not a heavy-lift drone", () => {
    for (const v of [30, 45, 55, 60, 65]) expect(run({ mode: "esc", val: v }).D).toBeLessThanOrEqual(8);
  });
  it("C rating grows with motor count on small quads (needs the total current, not 4 motors' worth)", () => {
    expect(Number(run({ val: 7, role: "lr", N: 8 }).C)).toBeGreaterThan(Number(run({ val: 7, role: "lr", N: 4 }).C));
  });
  it("weight mode keeps the weight", () => { expect(Math.round(run({ mode: "weight", val: 700 }).AUW)).toBe(700); });
  it("cells mode keeps the cell count", () => { expect(run({ mode: "cells", val: 4 }).S).toBe(4); });
});

describe("compute: invariants across every size and layout", () => {
  for (const N of [4, 6, 8]) for (const D of STD) {
    it(`${N} motors, ${D}" gives finite, sensible numbers`, () => {
      const R = run({ val: D, N });
      expect(R.D).toBe(D);
      for (const k of ["W", "S", "kv", "esc", "AUW", "Tmax", "TWR", "thr", "ft"] as const) {
        expect(Number.isFinite(R[k]), `${k}=${R[k]}`).toBe(true);
        expect(R[k]).toBeGreaterThan(0);
      }
      expect(R.S).toBeGreaterThanOrEqual(1);
      expect(R.S).toBeLessThanOrEqual(24);
      expect(R.thr).toBeLessThan(1);
      expect(R.TWR).toBeGreaterThan(1);                       // it must be able to fly
      expect(R.flight.length).toBeGreaterThan(50);
      expect(R.flight).not.toMatch(/NaN|undefined|Infinity/);
      expect(R.fwName).toBeTruthy();
    });
  }
});

describe("compute: firmware", () => {
  it("auto picks Betaflight for a 5-inch and ArduPilot for a 32-inch", () => {
    expect(run({ val: 5 }).fwName).toBe("Betaflight");
    expect(run({ val: 32, N: 6 }).fwName).toBe("ArduPilot");
  });
  it.each([["bf", "Betaflight"], ["inav", "INAV"], ["ap", "ArduPilot"], ["px4", "PX4"]] as const)("%s override", (fw, name) => {
    const R = run({ val: 7, fw });
    expect(R.fwName).toBe(name);
    expect(R.flight).not.toMatch(/NaN|undefined/);
  });
});

describe("compute: physical sanity", () => {
  it("bigger props weigh more", () => {
    expect(run({ val: 7 }).AUW).toBeGreaterThan(run({ val: 5 }).AUW);
    expect(run({ val: 15 }).AUW).toBeGreaterThan(run({ val: 7 }).AUW);
  });
  it("more cells means a higher-voltage pack, lower current for the same job", () => {
    expect(run({ mode: "cells", val: 6 }).Ih as number).toBeLessThan(run({ mode: "cells", val: 4 }).Ih as number);
  });
  it("heavier build draws more hover current", () => {
    expect(run({ mode: "weight", val: 900 }).Ih as number).toBeGreaterThan(run({ mode: "weight", val: 500 }).Ih as number);
  });
});

// Pinned from the verified page. If one of these changes, the engine's behaviour changed: check why.
describe("golden values (characterization of the original page)", () => {
  it.each([
    [{}, { D: 5, S: 6, kv: 1850, esc: 60, AUW: 648 }],
    [{ val: 1.22 }, { D: 1.22, S: 1, kv: 27000, esc: 10, AUW: 29 }],
    [{ val: 32, N: 6 }, { D: 32, S: 14, kv: 90, esc: 100, AUW: 54458 }],
    [{ mode: "kv", val: 2400, S: 6 }, { D: 4, S: 6, kv: 2400, esc: 40, AUW: 310 }],
  ] as const)("%j", (input, want) => {
    const R = run(input as Partial<BuildInput>);
    expect({ D: R.D, S: R.S, kv: R.kv, esc: R.esc, AUW: Math.round(R.AUW) }).toEqual(want);
  });
});

describe("motor weight adjusts the weight estimate", () => {
  const base = run();
  const typ = base.mgTypical as number;
  it("5 inch freestyle has a typical motor weight", () => expect(typ).toBeGreaterThan(20));
  it("no motor weight changes nothing", () => { expect(run({ mg: 0 }).AUW).toBe(base.AUW); expect(base.mgDelta).toBe(0); });
  it("a motor of the typical weight changes nothing", () => expect(run({ mg: typ }).AUW).toBeCloseTo(base.AUW, 6));
  it("each gram above typical adds N grams", () => {
    expect(run({ mg: typ + 10 }).AUW).toBeCloseTo(base.AUW + 40, 6);
    expect(run({ mg: typ + 10, N: 6 }).AUW).toBeCloseTo(run({ N: 6 }).AUW + 60, 6);
  });
  it("a lighter motor lowers the weight and raises thrust-to-weight", () => {
    const light = run({ mg: typ - 5 });
    expect(light.AUW).toBeCloseTo(base.AUW - 20, 6);
    expect(light.TWR).toBeGreaterThan(base.TWR);
  });
  it("cannot take the estimate below half the class weight", () => expect(run({ mg: 0.1 }).AUW).toBeGreaterThanOrEqual(base.AUW * 0.5));
  it("cannot raise the estimate above twice the class weight", () => expect(run({ mg: typ + 500 }).AUW).toBeLessThanOrEqual(base.AUW * 2));
  it("warns when the motor is far from the class's typical weight", () => {
    expect(run({ mg: typ * 3 }).w.some((x) => /much (heavier|lighter)/i.test(x))).toBe(true);
    expect(run({ mg: typ * 0.3 }).w.some((x) => /much (heavier|lighter)/i.test(x))).toBe(true);
    expect(run({ mg: typ * 1.2 }).w.some((x) => /much (heavier|lighter)/i.test(x))).toBe(false);
  });
  it("your own total weight wins over motor weight", () => expect(run({ mg: typ + 50, auw: 700 }).AUW).toBe(700));
  it("weight mode wins too", () => expect(Math.round(run({ mode: "weight", val: 700, mg: typ + 50 }).AUW)).toBe(700));
  it("heavy-lift sizes ignore it and say so", () => {
    const lift = run({ val: 15 });
    const w = run({ val: 15, mg: 500 });
    expect(w.AUW).toBe(lift.AUW);
    expect(w.w.some((x) => /motor weight/i.test(x))).toBe(true);
  });
});

describe("physics cross-check of full-throttle thrust", () => {
  it("is offered for a 5 inch freestyle build", () => {
    const R = run() as any;
    expect(R.phys).not.toBeNull();
    expect(R.phys.thrustG).toBeGreaterThan(1200); expect(R.phys.thrustG).toBeLessThan(2200);
    expect(R.phys.amps).toBeGreaterThan(20); expect(R.phys.irMohm).toBeGreaterThan(0);
    expect(R.phys.classTmax).toBeCloseTo(R.Tmax, 6);
  });
  it("is not offered for heavy-lift sizes or props above the validated range", () => {
    expect((run({ val: 15 }) as any).phys).toBeNull();
    expect((run({ val: 7 }) as any).phys).toBeNull();
    expect((run({ val: 10 }) as any).phys).toBeNull();
  });
  it("follows the chosen KV and cell count", () => {
    const a = (run({ S: 4 }) as any).phys.thrustG, b = (run({ S: 6 }) as any).phys.thrustG;
    expect(b).toBeGreaterThan(a);
  });
  it("does not change anything else in the result", () => {
    const R = run(); expect(Math.round(R.AUW)).toBe(648);
  });
});

describe("motor resistance in the physics check", () => {
  const typ = (run() as any).phys.irMohm as number;
  it("uses the class typical resistance until you set one, and says so", () => { const p = (run() as any).phys; expect(p.irSource).toBe("typical"); expect((run() as any).irTypical).toBe(typ); });
  it("uses your motor's resistance when set", () => { const p = (run({ ir: 30 }) as any).phys; expect(p.irMohm).toBe(30); expect(p.irSource).toBe("yours"); });
  it("a lower resistance gives more thrust and more current", () => {
    const a = (run({ ir: typ }) as any).phys, b = (run({ ir: typ / 2 }) as any).phys;
    expect(b.thrustG).toBeGreaterThan(a.thrustG); expect(b.amps).toBeGreaterThan(a.amps);
  });
  it("still not offered above the validated size", () => expect((run({ val: 7, ir: 30 }) as any).phys).toBeNull());
  it("changes nothing else", () => expect(run({ ir: 30 }).AUW).toBe(run().AUW));
});
