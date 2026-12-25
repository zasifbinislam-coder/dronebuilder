import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseStaticFile, figureOfMerit, summarizeByDiameter, DIAMETER_BINS, type PropStatic } from "./propData";
import { xi } from "./engine";

const FILE = `RPM        CT        CP
 1000.000  0.100000  0.150000
 2000.000  0.120000  0.120000
 3000.000  0.125000  0.115000
 4000.000  0.126000  0.114000
 5000.000  0.127000  0.113000
`;

describe("figureOfMerit", () => {
  it("is sqrt(2/pi) x Ct^1.5 / Cp", () => expect(figureOfMerit(0.125, 0.115)).toBeCloseTo(Math.sqrt(2 / Math.PI) * 0.125 ** 1.5 / 0.115, 10));
  it("is null for non-positive coefficients", () => { expect(figureOfMerit(0, 0.1)).toBeNull(); expect(figureOfMerit(0.1, 0)).toBeNull(); expect(figureOfMerit(-1, 0.1)).toBeNull(); });
});

describe("parseStaticFile", () => {
  it("reads diameter and pitch from the file name and uses the upper half of the RPM range", () => {
    const p = parseStaticFile("apce_9x6_static_0001.txt", FILE)!;
    expect(p).toMatchObject({ id: "apce_9x6", fam: "apce", D: 9, P: 6, rpmMax: 5000 });
    expect(p.ct).toBeCloseTo(0.126, 6); // median of the points at 2500 RPM and above: 0.125, 0.126, 0.127
    expect(p.cp).toBeCloseTo(0.114, 6);
    expect(p.fm).toBeCloseTo(figureOfMerit(0.126, 0.114)!, 6);
  });
  it("accepts decimal sizes", () => expect(parseStaticFile("apcff_4.2x4_static_0615rd.txt", FILE)).toMatchObject({ D: 4.2, P: 4 }));
  it("returns null for other file kinds", () => expect(parseStaticFile("apce_9x6_geom.txt", FILE)).toBeNull());
  it("returns null with too few usable points", () => expect(parseStaticFile("apce_9x6_static_1.txt", "RPM CT CP\n1000 0.1 0.1\n")).toBeNull());
  it("skips garbage lines instead of failing", () => expect(parseStaticFile("apce_9x6_static_1.txt", FILE + "abc def ghi\n\n")).not.toBeNull());
});

describe("summarizeByDiameter", () => {
  const mk = (D: number, fm: number): PropStatic => ({ id: `x${D}`, fam: "x", D, P: 4, ct: 0.1, cp: 0.1, fm, rpmMax: 1 });
  it("gives quartiles for bins that have props and skips empty ones", () => {
    const s = summarizeByDiameter([mk(4, 0.4), mk(4.5, 0.5), mk(4.2, 0.6)], [[3, 5], [5, 7]]);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ lo: 3, hi: 5, n: 3, median: 0.5 });
  });
});

describe("the engine's hover efficiency against measured prop data (UIUC Propeller Database)", () => {
  const props = (JSON.parse(readFileSync(new URL("../data/prop-static.json", import.meta.url), "utf8")) as { items: PropStatic[] }).items;
  const bins = summarizeByDiameter(props, DIAMETER_BINS);
  it("has measured data in most size bins", () => expect(bins.length).toBeGreaterThanOrEqual(5));
  it("xi(D) is the prop figure of merit times motor and ESC efficiency, so 0.6 to 0.95 of the measured median", () => {
    for (const b of bins) {
      const ratio = xi((b.lo + b.hi) / 2) / b.median;
      expect(ratio, `${b.lo}-${b.hi}" ratio ${ratio.toFixed(2)}`).toBeGreaterThan(0.6);
      expect(ratio, `${b.lo}-${b.hi}" ratio ${ratio.toFixed(2)}`).toBeLessThan(0.95);
    }
  });
});
