import bundled from "@/data/catalog.json";
import { loadCategoryDb } from "./catalogDb";
import { INGEST_SHOPS, type Row } from "./ingest";

export const SHOP_NAMES: Record<string, string> = { manual: "Added by hand", ...Object.fromEntries(INGEST_SHOPS.map((s) => [s.id, s.name])) };
const all = (bundled as unknown as { items: Row[]; generatedAt: string });
const TTL = 6 * 3600_000;
const cache = new Map<string, { at: number; rows: Row[]; source: "database" | "bundled" }>();

/** Rows of one category: from Supabase when it has them (kept fresh by the scheduled job), else the copy shipped with the app. */
export async function getCategory(k: string): Promise<{ rows: Row[]; source: "database" | "bundled" }> {
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL) return hit;
  const db = await loadCategoryDb(k);
  // when the database did not answer, retry in 5 minutes instead of serving the bundled copy for the full 6 hours
  const v = { at: db ? Date.now() : Date.now() - TTL + 5 * 60_000, rows: db ?? all.items.filter((i) => i.k === k), source: (db ? "database" : "bundled") as "database" | "bundled" };
  cache.set(k, v);
  return v;
}
export const bundledStats = () => ({ total: all.items.length, generatedAt: all.generatedAt, counts: all.items.reduce<Record<string, number>>((m, i) => ((m[i.k] = (m[i.k] ?? 0) + 1), m), {}) });
