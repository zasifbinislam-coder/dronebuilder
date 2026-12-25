import { describe, it, expect } from "vitest";
import { landedBdt, parseLanded, DEFAULT_LANDED, landedParams } from "./landed";

describe("landedBdt", () => {
  it("applies (price + shipping) x FX x (1 + duty) x (1 + VAT)", () => {
    expect(landedBdt(100, 125, { duty: 14, vat: 15, ship: 10 })).toBeCloseTo(110 * 125 * 1.14 * 1.15, 6);
  });
  it("with zero duty, VAT and shipping equals price x FX", () => expect(landedBdt(20, 125, { duty: 0, vat: 0, ship: 0 })).toBe(2500));
  it("returns null without a price or FX rate", () => {
    expect(landedBdt(null, 125, DEFAULT_LANDED)).toBeNull();
    expect(landedBdt(10, null, DEFAULT_LANDED)).toBeNull();
  });
});

describe("parseLanded", () => {
  it("defaults to 14% duty, 15% VAT, no shipping", () => expect(parseLanded({})).toEqual({ duty: 14, vat: 15, ship: 0 }));
  it("reads valid values, including zero", () => expect(parseLanded({ duty: "0", vat: "5", ship: "3.5" })).toEqual({ duty: 0, vat: 5, ship: 3.5 }));
  it("falls back on garbage, negatives and absurd values", () => {
    expect(parseLanded({ duty: "abc", vat: "-1", ship: "NaN" })).toEqual(DEFAULT_LANDED);
    expect(parseLanded({ duty: "500", vat: "101", ship: "100000" })).toEqual(DEFAULT_LANDED);
  });
});

describe("landedParams", () => {
  it("is empty when everything is default, so URLs stay clean", () => expect(landedParams(DEFAULT_LANDED)).toBe(""));
  it("lists only the changed values", () => expect(landedParams({ duty: 20, vat: 15, ship: 4 })).toBe("&duty=20&ship=4"));
});
