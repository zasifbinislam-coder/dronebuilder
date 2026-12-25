import type { Row } from "./ingest";
import { first } from "./webParams";

export type CatalogQuery = { q: string; shop: string; stock: boolean; max: number | null; sort: "price" | "price-desc" | "name" };
const SORTS = ["price", "price-desc", "name"] as const;
const norm = (s: string) => s.toLowerCase().replace(/\bkv\s?(\d{2,5})\b/g, "$1kv");

export function parseCatalogQuery(sp: Record<string, string | string[] | undefined>, shopIds: string[]): CatalogQuery {
  const shop = first(sp.shop), maxRaw = first(sp.max), sort = first(sp.sort) ?? "";
  const max = Number(maxRaw);
  return {
    q: (first(sp.q) ?? "").toLowerCase().trim().slice(0, 60),
    shop: shop && shopIds.includes(shop) ? shop : "",
    stock: first(sp.stock) === "1",
    max: maxRaw && Number.isFinite(max) && max > 0 ? max : null,
    sort: (SORTS as readonly string[]).includes(sort) ? (sort as CatalogQuery["sort"]) : "price",
  };
}

export function filterCatalog(rows: Row[], query: CatalogQuery): Row[] {
  const words = norm(query.q).split(/\s+/).filter(Boolean);
  const out = rows.filter((r) => {
    if (query.shop && r.s !== query.shop) return false;
    if (query.stock && !r.a) return false;
    if (query.max != null && (r.usd == null || r.usd > query.max)) return false;
    const n = norm(r.n);
    return words.every((w) => n.includes(w));
  });
  const price = (r: Row, dir: 1 | -1) => (r.usd == null ? Infinity : r.usd * dir);
  if (query.sort === "name") return out.sort((a, b) => a.n.localeCompare(b.n));
  const dir = query.sort === "price" ? 1 : -1;
  return out.sort((a, b) => (price(a, dir) === price(b, dir) ? 0 : price(a, dir) < price(b, dir) ? -1 : 1));
}
