import { describe, it, expect } from "vitest";
import { tweenText, ease } from "./tween";

describe("tweenText", () => {
  it("moves every number and keeps the decimals of the target", () => {
    expect(tweenText("100 A, 10.0 min", "200 A, 20.0 min", 0.5)).toBe("150 A, 15.0 min");
  });
  it("ends on exactly the target text", () => { expect(tweenText("1 g", "313,163.43 BDT", 1)).toBe("313,163.43 BDT"); expect(tweenText("5 g", "9 g", 1)).toBe("9 g"); });
  it("keeps thousands separators", () => { expect(tweenText("1,000 BDT", "3,000 BDT", 0.5)).toBe("2,000 BDT"); });
  it("jumps when the wording changed", () => { expect(tweenText("no prices yet", "200 BDT", 0.2)).toBe("200 BDT"); });
});
describe("ease", () => {
  it("runs from 0 to 1 and never overshoots", () => {
    expect(ease(0)).toBe(0); expect(ease(1)).toBe(1); expect(ease(2)).toBe(1); expect(ease(0.5)).toBeGreaterThan(0.5);
  });
});
