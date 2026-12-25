import { describe, it, expect } from "vitest";
import { pickPatch } from "./motorPick";
import type { SpecRow } from "./motorSpecs";

const spec = (o: Partial<SpecRow>): SpecRow => ({ m: "iFlight", n: "XING2 2207", u: null, kv: 1855, st: "2207", s: [4, 6], g: 31, ir: 48, ic: null, ip: null, mt: 16, usd: null, ...o });

describe("pickPatch", () => {
  it("sets the KV and the motor weight", () => expect(pickPatch(spec({}), 6).patch).toEqual({ kvOv: 1855, mg: 31, ir: 48 }));
  it("clears an earlier motor weight when this motor has none", () => expect(pickPatch(spec({ g: null }), 6).patch).toEqual({ kvOv: 1855, mg: 0, ir: 48 }));
  it("clears an earlier resistance when this motor has none", () => expect(pickPatch(spec({ ir: null }), 6).patch).toEqual({ kvOv: 1855, mg: 31, ir: 0 }));
  it("keeps the cell count when it is inside the motor's range", () => expect("S" in pickPatch(spec({ s: [4, 6] }), 5).patch).toBe(false));
  it("keeps the cell count when the motor does not say", () => expect("S" in pickPatch(spec({ s: null }), 9).patch).toBe(false));
  it("moves the cell count to the nearest end of the range when it is outside", () => {
    expect(pickPatch(spec({ s: [4, 6] }), 8).patch.S).toBe(6);
    expect(pickPatch(spec({ s: [4, 6] }), 2).patch.S).toBe(4);
  });
  it("says what it set, including a cell count change", () => {
    expect(pickPatch(spec({}), 6).message).toBe("Set 1855 KV, 31 g per motor and 48 mΩ.");
    expect(pickPatch(spec({ s: [4, 6] }), 8).message).toBe("Set 1855 KV, 31 g per motor, 48 mΩ and 6S (this motor is rated 4-6S).");
    expect(pickPatch(spec({ g: null, s: [6, 6] }), 8).message).toBe("Set 1855 KV, 48 mΩ and 6S (this motor is rated 6S). No weight published, so the weight estimate is unchanged.");
  });
});
