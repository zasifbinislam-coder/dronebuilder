import { describe, it, expect } from "vitest";
import { buildSpecIndex, matchSpec, specLine } from "./motorJoin";
import type { SpecRow } from "./motorSpecs";

const row = (o: Partial<SpecRow>): SpecRow => ({ m: "X", n: "N", u: null, kv: null, st: null, s: null, g: null, ir: null, ic: null, ip: null, mt: null, usd: null, ...o });
const specs = [
  row({ m: "DeepSpaceFPV", n: "RED LINE 3115", kv: 900, g: 111.7 }),
  row({ m: "GEPRC", n: "GR1404", kv: 4500, g: 9.8 }),
  row({ m: "RATEFPV", n: "3115", kv: 900, g: 100 }),
  row({ m: "iFlight", n: "XING2 2207", kv: 1855, g: 31 }),
  row({ m: "iFlight", n: "XING 2207", kv: 1855, g: 33 }),
  row({ m: "Foo", n: "Z100", kv: 2000, g: 20 }),
  row({ m: "Foo", n: "Z100", kv: 2000, g: 25 }),
  row({ m: "Foo", n: "Same", kv: 3000, g: 20, ip: 40 }),
  row({ m: "Foo", n: "Same", kv: 3000, g: 20, ip: 40 }),
];
const idx = buildSpecIndex(specs);

describe("matchSpec", () => {
  it("matches on model name and KV even when the maker is named differently", () => expect(matchSpec(idx, "DeepSpace RED LINE 3115 900KV 6S FPV Motor", 900)?.g).toBe(111.7));
  it("matches a model with the maker in the title", () => expect(matchSpec(idx, "GEPRC GR1404 4500KV Motor, 14 x 4 mm Stator, 2-4S", 4500)?.n).toBe("GR1404"));
  it("does not match when the KV differs", () => expect(matchSpec(idx, "GEPRC GR1404 3000KV Motor", 3000)).toBeNull());
  it("needs the maker in the title for a short model name", () => {
    expect(matchSpec(idx, "Brushless Motor 3115 900KV for long range", 900)).toBeNull();
    expect(matchSpec(idx, "RATEFPV RATE 3115 900KV Brushless Motor", 900)?.m).toBe("RATEFPV");
  });
  it("prefers the longest model name", () => expect(matchSpec(idx, "iFlight XING2 2207 1855KV Motor", 1855)?.g).toBe(31));
  it("returns null when candidates disagree", () => expect(matchSpec(idx, "Foo Z100 2000KV motor", 2000)).toBeNull());
  it("returns a row when duplicate candidates agree", () => expect(matchSpec(idx, "Foo Same 3000KV motor", 3000)?.ip).toBe(40));
  it("returns null without a KV or a title", () => {
    expect(matchSpec(idx, "GEPRC GR1404 Motor", null)).toBeNull();
    expect(matchSpec(idx, "", 4500)).toBeNull();
  });
});

describe("specLine", () => {
  it("lists only the published values", () => expect(specLine(row({ g: 33.5, ir: 48, ip: 55, mt: 16 }))).toBe("33.5 g · 48 mΩ · peak 55 A · 16 mm mount"));
  it("skips missing values", () => expect(specLine(row({ g: 9.8 }))).toBe("9.8 g"));
  it("is empty when nothing is published", () => expect(specLine(row({}))).toBe(""));
});
