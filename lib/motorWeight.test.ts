import { describe, it, expect } from "vitest";
import { typicalMotorG, typicalMotorIr } from "./motorWeight";

describe("typicalMotorG", () => {
  it("looks up the first stator code in a class description", () => {
    expect(typicalMotorG("2207")).toBe(34);
    expect(typicalMotorG("1404 (1505, 2004)")).toBe(9.5);
    expect(typicalMotorG("2004-2106")).toBe(17.3);
  });
  it("is null for an unknown stator or text without one", () => {
    expect(typicalMotorG("9999")).toBeNull();
    expect(typicalMotorG("per motor datasheet")).toBeNull();
    expect(typicalMotorG("")).toBeNull();
  });
});

describe("stator codes with a decimal part", () => {
  it("skips a half-size code like 2806.5 and uses the next whole code", () => {
    expect(typicalMotorG("2806.5 / 2807 (2809)")).toBe(typicalMotorG("2807"));
    expect(typicalMotorIr("2806.5 / 2807 (2809)")).toBe(typicalMotorIr("2807"));
  });
});

describe("typicalMotorIr", () => {
  it("looks up the first stator code, in milliohms", () => {
    expect(typicalMotorIr("2207")).toBe(55.2);
    expect(typicalMotorIr("1404 (1505, 2004)")).toBe(220);
  });
  it("is null when unknown", () => { expect(typicalMotorIr("9999")).toBeNull(); expect(typicalMotorIr("")).toBeNull(); });
});

describe("whoop stators with a leading zero", () => {
  it("finds weight and resistance for a 0702 class", () => {
    expect(typicalMotorG("0702 (0802)")).toBe(1.4);
  });
  it("finds resistance for 0802 and 0703", () => {
    expect(typicalMotorIr("0802")).not.toBeNull();
    expect(typicalMotorIr("0703")).not.toBeNull();
  });
});
