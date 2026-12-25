import { describe, it, expect, vi, afterEach } from "vitest";
import { pushShop, loadCategoryDb, toDb, fromDb } from "./catalogDb";
import type { Row } from "./ingest";

const row = (i: number): Row => ({ k: "motor", n: `M${i}`, s: "x", u: `https://x/p/${i}`, p: 10, c: "USD", usd: 10, a: true, sp: { kv: 100 } });
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co"; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
afterEach(() => vi.unstubAllGlobals());

describe("pushShop", () => {
  it("sends batches of 500 with the secret in the body only, then one finish call", async () => {
    const calls: any[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: any) => { calls.push({ url, init, body: JSON.parse(init.body) }); return new Response(String(calls.at(-1).body.p_rows.length)); }));
    const r = await pushShop("s".repeat(40), "x", Array.from({ length: 1200 }, (_, i) => row(i)), { complete: true });
    expect(r).toEqual({ saved: 1200, removedStale: true });
    expect(calls.map((c) => [c.body.p_rows.length, c.body.p_finish])).toEqual([[500, false], [500, false], [200, false], [0, true]]);
    expect(calls.every((c) => c.url === "https://proj.supabase.co/rest/v1/rpc/catalog_sync" && !JSON.stringify(c.init.headers).includes("sssss"))).toBe(true);
    expect(calls[3].body.p_started).toBeTruthy();
  });
  it("never removes stale rows after an incomplete read or an empty result", async () => {
    const f = vi.fn(async () => new Response("1")); vi.stubGlobal("fetch", f);
    expect((await pushShop("s".repeat(40), "x", [row(1)], { complete: false })).removedStale).toBe(false);
    expect((await pushShop("s".repeat(40), "x", [], { complete: true })).removedStale).toBe(false);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("fails loudly when the database refuses", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("bad sync secret", { status: 403 })));
    await expect(pushShop("s".repeat(40), "x", [row(1)], { complete: true })).rejects.toThrow(/403/);
  });
});

describe("loadCategoryDb", () => {
  it("returns null (so the app falls back to its bundled copy) when the table is missing or empty", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    expect(await loadCategoryDb("motor")).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("[]")));
    expect(await loadCategoryDb("motor")).toBeNull();
    expect(await loadCategoryDb("motor; drop")).toBeNull();
  });
  it("pages through results and maps columns back", async () => {
    const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ shop: "x", ...toDb(row(i)) }));
    const f = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(mk(1000)))).mockResolvedValueOnce(new Response(JSON.stringify(mk(5))));
    vi.stubGlobal("fetch", f);
    const rows = (await loadCategoryDb("motor"))!;
    expect(rows).toHaveLength(1005);
    expect(rows[0]).toEqual(fromDb({ shop: "x", ...toDb(row(0)) }, "x"));
    expect(f.mock.calls[1][0]).toContain("offset=1000");
  });
});
