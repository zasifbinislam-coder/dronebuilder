import { describe, it, expect } from "vitest";
import { first, httpUrl } from "./webParams";
import { parseCatalogQuery } from "./catalogFilter";
import { parseLanded, DEFAULT_LANDED } from "./landed";

describe("first", () => {
  it("takes the first of a repeated query parameter", () => {
    expect(first(["a", "b"])).toBe("a");
    expect(first("a")).toBe("a");
    expect(first(undefined)).toBeUndefined();
    expect(first([])).toBeUndefined();
  });
});
describe("httpUrl", () => {
  it("keeps http(s) links and drops everything else", () => {
    expect(httpUrl("https://shop.example/p/1")).toBe("https://shop.example/p/1");
    expect(httpUrl("http://shop.example/p/1")).toBe("http://shop.example/p/1");
    expect(httpUrl("javascript:alert(1)")).toBeNull();
    expect(httpUrl(" JaVaScRiPt:alert(1)")).toBeNull();
    expect(httpUrl("data:text/html,x")).toBeNull();
    expect(httpUrl("")).toBeNull();
    expect(httpUrl(undefined)).toBeNull();
  });
});
describe("repeated query parameters do not crash the parsers", () => {
  it("catalog query", () => {
    expect(parseCatalogQuery({ q: ["Ab", "cd"], max: ["5", "9"], sort: ["name", "price"], shop: ["a"], stock: ["1"] }, ["a"])).toEqual({ q: "ab", shop: "a", stock: true, max: 5, sort: "name" });
  });
  it("landed settings", () => {
    expect(parseLanded({ duty: ["1", "2"], vat: ["x"], ship: undefined })).toEqual({ ...DEFAULT_LANDED, duty: 1 });
  });
});
