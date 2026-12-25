import { describe, it, expect } from "vitest";
import { parseCatalogQuery, filterCatalog, type CatalogQuery } from "./catalogFilter";
import type { Row } from "./ingest";

const row = (n: string, s: string, usd: number | null, a = true): Row => ({ k: "motor", n, s, u: "https://x/" + n, usd, a } as unknown as Row);
const rows = [row("U13 KV130", "a", 300), row("2207 KV1850", "b", 20), row("2306 KV2400", "a", null), row("1404 KV3800", "b", 15, false)];
const Q: CatalogQuery = { q: "", shop: "", stock: false, max: null, sort: "price" };

describe("parseCatalogQuery", () => {
  it("defaults", () => expect(parseCatalogQuery({}, ["a"])).toEqual(Q));
  it("ignores garbage", () => {
    expect(parseCatalogQuery({ max: "abc" }, []).max).toBeNull();
    expect(parseCatalogQuery({ max: "-5" }, []).max).toBeNull();
    expect(parseCatalogQuery({ sort: "zzz" }, []).sort).toBe("price");
    expect(parseCatalogQuery({ shop: "nope" }, ["a"]).shop).toBe("");
  });
  it("trims, lowercases and cuts q to 60", () => expect(parseCatalogQuery({ q: "  ABC" + "x".repeat(80) }, []).q).toBe(("abc" + "x".repeat(80)).slice(0, 60)));
  it("reads valid values", () => expect(parseCatalogQuery({ shop: "a", stock: "1", max: "50", sort: "name" }, ["a"])).toMatchObject({ shop: "a", stock: true, max: 50, sort: "name" }));
});

describe("filterCatalog", () => {
  it("matches kv130 against 'U13 KV130'", () => expect(filterCatalog(rows, { ...Q, q: "kv130" }).map((r) => r.n)).toEqual(["U13 KV130"]));
  it("normalises 'kv 130'", () => expect(filterCatalog(rows, { ...Q, q: "u13 kv 130" })).toHaveLength(1));
  it("stock only", () => expect(filterCatalog(rows, { ...Q, stock: true }).every((r) => r.a)).toBe(true));
  it("shop", () => expect(filterCatalog(rows, { ...Q, shop: "b" }).map((r) => r.s)).toEqual(["b", "b"]));
  it("max price drops null-price rows", () => expect(filterCatalog(rows, { ...Q, max: 100 }).map((r) => r.n)).toEqual(["1404 KV3800", "2207 KV1850"]));
  it("sorts price ascending with null last", () => expect(filterCatalog(rows, Q).map((r) => r.usd)).toEqual([15, 20, 300, null]));
  it("sorts price descending with null last", () => expect(filterCatalog(rows, { ...Q, sort: "price-desc" }).map((r) => r.usd)).toEqual([300, 20, 15, null]));
  it("sorts by name", () => expect(filterCatalog(rows, { ...Q, sort: "name" })[0].n).toBe("1404 KV3800"));
  it("no match gives empty", () => expect(filterCatalog(rows, { ...Q, q: "zzz" })).toEqual([]));
});
