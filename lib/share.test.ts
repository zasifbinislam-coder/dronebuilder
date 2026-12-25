import { describe, it, expect } from "vitest";
import { parseInput, toQuery, sanitizeInput } from "./share";
import { DEFAULT_INPUT } from "./types";
import { compute } from "./engine";
import { partsList } from "./export";
import { PRESETS, presetHref } from "./presets";

describe("share links", () => {
  it("the default build has an empty link", () => { expect(toQuery(DEFAULT_INPUT)).toBe(""); });
  it("round-trips a build", () => {
    const b = { ...DEFAULT_INPUT, mode: "kv" as const, val: 2400, S: 6, N: 6, fw: "inav" as const };
    expect(parseInput(toQuery(b))).toEqual(b);
  });
  it("ignores unknown fields and falls back on invalid ones", () => {
    const b = parseInput("val=abc&N=99&fw=rm-rf&mode=wb&evil=1&role=<script>");
    expect(b.mode).toBe("wb");
    expect(b.val).toBe(DEFAULT_INPUT.val);
    expect(b.N).toBe(DEFAULT_INPUT.N);
    expect(b.fw).toBe("auto");
    expect(b.role).toBe("");
    expect(b).not.toHaveProperty("evil");
  });
  it("clamps absurd numbers so the engine is never fed them", () => {
    expect(parseInput("val=1e99").val).toBe(DEFAULT_INPUT.val);
    expect(parseInput("val=-5").val).toBe(DEFAULT_INPUT.val);
    expect(parseInput("N=2").N).toBe(DEFAULT_INPUT.N);
  });
  it("sanitizeInput handles non-objects from the database", () => {
    for (const bad of [null, undefined, 5, "x", [1, 2]]) expect(sanitizeInput(bad)).toEqual(DEFAULT_INPUT);
  });
  it("whatever comes out can be computed", () => {
    for (const q of ["", "val=40&N=8", "mode=wb&val=30", "mode=kv&val=50&S=24", "mode=esc&val=300", "mode=weight&val=120000", "mode=cells&val=24"]) {
      const R: any = compute(parseInput(q));
      expect(Number.isFinite(R.AUW)).toBe(true);
      expect(R.flight).not.toMatch(/NaN|undefined/);
    }
  });
});

describe("presets", () => {
  it("every preset opens a valid, computable build", () => {
    expect(PRESETS).toHaveLength(6);
    for (const p of PRESETS) {
      const href = presetHref(p);
      const input = parseInput(href.includes("?") ? href.split("?")[1] : "");
      const R: any = compute(input);
      expect(R.D, p.name).toBe(p.input.val);
      expect(R.TWR).toBeGreaterThan(1);
    }
  });
});

describe("parts list", () => {
  it("contains every part and no junk", () => {
    const R: any = compute(DEFAULT_INPUT);
    const t = partsList("My 5 inch", R);
    for (const w of ["Frame:", "Props:", "Motors:", "ESC:", "Battery:", "Flight ctrl:", "Firmware:", "estimates"]) expect(t).toContain(w);
    expect(t).not.toMatch(/NaN|undefined|\[object/);
  });
});

describe("motor weight field", () => {
  it("is omitted from the link when zero and kept when set", () => {
    expect(toQuery(DEFAULT_INPUT)).not.toMatch(/mg=/);
    expect(parseInput("mg=33.5").mg).toBe(33.5);
  });
  it("falls back to 0 when invalid", () => {
    expect(parseInput("mg=-4").mg).toBe(0);
    expect(parseInput("mg=abc").mg).toBe(0);
    expect(parseInput("mg=99999").mg).toBe(0);
  });
});

describe("motor resistance field", () => {
  it("is omitted from the link when zero and kept when set", () => {
    expect(toQuery(DEFAULT_INPUT)).not.toMatch(/ir=/);
    expect(parseInput("ir=48.5").ir).toBe(48.5);
  });
  it("falls back to 0 when invalid", () => {
    expect(parseInput("ir=-4").ir).toBe(0);
    expect(parseInput("ir=abc").ir).toBe(0);
    expect(parseInput("ir=99999").ir).toBe(0);
  });
});
