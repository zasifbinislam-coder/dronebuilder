import { describe, it, expect } from "vitest";
import { parseNum, parseCells, isDroneMotor, statorCode, slimMotor, filterSpecs, medianWeightByStator, medianIrByStator, searchSpecs, type SpecRow } from "./motorSpecs";

const raw = {
  Manufacturer: "BrotherHobby", Name: "Returner R6 2207 Rainbow", Application: "FPV Drone", Link: "https://example.com/m",
  "KV (RPM/V)": "2400", "Cell Count (S)": "4-6", "Stator Diameter (mm)": "22.0", "Stator Height (mm)": "7.0",
  "Weight (incl. Cable) (g)": "33.5", "Internal Resistance (mΩ)": "48.0", "Continuous Current (A)": "not published", "Peak Current (A)": "55",
  "Continuous Power (W)": "", "Mounting Pattern Diameter (mm)": "16.0", "Price ($)": "21.99",
};

describe("parsers", () => {
  it("parseNum reads numbers and treats placeholders as null", () => {
    expect(parseNum("34.0")).toBe(34);
    expect(parseNum("not published")).toBeNull();
    expect(parseNum("")).toBeNull();
    expect(parseNum(undefined)).toBeNull();
    expect(parseNum("abc")).toBeNull();
  });
  it("parseCells reads a single value or a range", () => {
    expect(parseCells("5-6")).toEqual([5, 6]);
    expect(parseCells("6")).toEqual([6, 6]);
    expect(parseCells("not published")).toBeNull();
    expect(parseCells("6-4")).toEqual([4, 6]);
  });
  it("isDroneMotor accepts FPV Drone and Multirotor in a comma list only", () => {
    expect(isDroneMotor("FPV Drone")).toBe(true);
    expect(isDroneMotor("RC Car, Multirotor")).toBe(true);
    expect(isDroneMotor("Industrial")).toBe(false);
    expect(isDroneMotor("RC Airplane, RC Boat")).toBe(false);
  });
  it("statorCode builds 2207 from 22 x 7 and is null when either is missing", () => {
    expect(statorCode(22, 7)).toBe("2207");
    expect(statorCode(28, 10)).toBe("2810");
    expect(statorCode(null, 7)).toBeNull();
    expect(statorCode(22, null)).toBeNull();
  });
});

describe("slimMotor", () => {
  it("keeps the fields the calculator can use", () => {
    expect(slimMotor(raw)).toEqual({ m: "BrotherHobby", n: "Returner R6 2207 Rainbow", u: "https://example.com/m", kv: 2400, st: "2207", s: [4, 6], g: 33.5, ir: 48, ic: null, ip: 55, mt: 16, usd: 21.99 });
  });
  it("returns null for motors outside drone use", () => expect(slimMotor({ ...raw, Application: "Industrial" })).toBeNull());
  it("returns null for rows with no name", () => expect(slimMotor({ ...raw, Name: "" })).toBeNull());
  it("treats zero resistance, weight and current as not published", () => {
    const r = slimMotor({ ...raw, "Internal Resistance (mΩ)": "0.0", "Weight (incl. Cable) (g)": "0", "Peak Current (A)": "0" });
    expect([r?.ir, r?.g, r?.ip]).toEqual([null, null, null]);
  });
  it("allows a missing link", () => expect(slimMotor({ ...raw, Link: "" })?.u).toBeNull());
  it("ignores non-http links", () => expect(slimMotor({ ...raw, Link: "javascript:alert(1)" })?.u).toBeNull());
});

const row = (o: Partial<SpecRow>): SpecRow => ({ m: "A", n: "X", u: null, kv: null, st: null, s: null, g: null, ir: null, ic: null, ip: null, mt: null, usd: null, ...o });
const rows = [row({ m: "iFlight", n: "XING2 2207", kv: 1855, st: "2207", s: [4, 6] }), row({ m: "T-Motor", n: "U13", kv: 130, st: "13090" }), row({ m: "iFlight", n: "XING 1404", kv: 3800, st: "1404", s: [2, 4] })];
describe("filterSpecs", () => {
  it("searches manufacturer and name, every word must match", () => {
    expect(filterSpecs(rows, { q: "iflight xing", st: "", mfr: "" })).toHaveLength(2);
    expect(filterSpecs(rows, { q: "iflight u13", st: "", mfr: "" })).toHaveLength(0);
  });
  it("matches a kv in the search text", () => expect(filterSpecs(rows, { q: "kv 1855", st: "", mfr: "" }).map((r) => r.n)).toEqual(["XING2 2207"]));
  it("filters by stator code", () => expect(filterSpecs(rows, { q: "", st: "1404", mfr: "" }).map((r) => r.n)).toEqual(["XING 1404"]));
  it("filters by manufacturer", () => expect(filterSpecs(rows, { q: "", st: "", mfr: "T-Motor" })).toHaveLength(1));
  it("returns nothing when nothing matches", () => expect(filterSpecs(rows, { q: "zzz", st: "", mfr: "" })).toEqual([]));
});

describe("medianWeightByStator", () => {
  const w = (st: string | null, g: number | null) => row({ st, g });
  it("takes the median per stator code", () => expect(medianWeightByStator([w("2207", 30), w("2207", 34), w("2207", 40), w("2207", 31), w("2207", 33)], 5)).toEqual({ "2207": 33 }));
  it("skips stators with too few weights", () => expect(medianWeightByStator([w("2207", 30), w("2207", 34)], 5)).toEqual({}));
  it("ignores rows without a stator or weight", () => expect(medianWeightByStator([w(null, 30), w("2207", null), w("2207", 30)], 1)).toEqual({ "2207": 30 }));
  it("averages the two middle values for an even count", () => expect(medianWeightByStator([w("1404", 9), w("1404", 10), w("1404", 12), w("1404", 13)], 4)).toEqual({ "1404": 11 }));
});

describe("searchSpecs", () => {
  const r = (o: Partial<SpecRow>) => row(o);
  const pool = [
    r({ m: "iFlight", n: "XING2 2207", kv: 1855, g: 31, ir: 50 }),
    r({ m: "iFlight", n: "XING-E 2207", kv: 2450, g: 33 }),
    r({ m: "Brand", n: "No KV 2207", kv: null }),
    r({ m: "Other", n: "Zzz", kv: 1000 }),
    r({ m: "iFlight", n: "XING 1404", kv: 3800, g: 9 }),
  ];
  it("returns only motors with a KV, since the picker sets the KV", () => expect(searchSpecs(pool, "2207", 10).map((x) => x.n)).toEqual(["XING2 2207", "XING-E 2207"]));
  it("respects the limit", () => expect(searchSpecs(pool, "xing", 2)).toHaveLength(2));
  it("puts names that start with the search first", () => expect(searchSpecs(pool, "xing-e", 5)[0].n).toBe("XING-E 2207"));
  it("ranks motors with a published weight above those without", () => {
    const p = [r({ m: "A", n: "M1 2207", kv: 1800 }), r({ m: "B", n: "M2 2207", kv: 1800, g: 30 })];
    expect(searchSpecs(p, "2207", 5).map((x) => x.n)).toEqual(["M2 2207", "M1 2207"]);
  });
  it("returns the top rows for an empty search", () => expect(searchSpecs(pool, "", 3)).toHaveLength(3));
  it("returns an empty list when nothing matches", () => expect(searchSpecs(pool, "nothing", 5)).toEqual([]));
});

describe("medianIrByStator", () => {
  const i = (st: string | null, ir: number | null) => row({ st, ir });
  it("takes the median internal resistance per stator code", () => expect(medianIrByStator([i("2207", 40), i("2207", 50), i("2207", 60)], 3)).toEqual({ "2207": 50 }));
  it("skips stators with too few values and rows without resistance", () => expect(medianIrByStator([i("2207", 40), i("2207", null), i("1404", 90)], 2)).toEqual({}));
});
