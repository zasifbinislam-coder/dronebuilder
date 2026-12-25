import { decodeEntities, rulesFor, score, packSize, type Candidate } from "./prices";

export type { Row as CatItem } from "./ingest";
import type { Row } from "./ingest";

/** Catalog rows matching a part search, as price candidates (same rules and scoring as the live shop search). */
export function fromCatalog(rows: Row[], names: Record<string, string>, part: string, query: string, limit = 8): Candidate[] {
  const rules = rulesFor(part, query);
  if (!rules) return [];
  const out: Candidate[] = [];
  for (const it of rows) {
    if (it.k !== part || it.p == null || it.p <= 0) continue;
    const name = decodeEntities(it.n);
    if (!rules.need.test(name) || rules.avoid.test(name)) continue;
    const sc = rules.score ? rules.score(name) : score(query, name);
    if (sc < 0.5) continue;
    out.push({ shop: names[it.s] ?? it.s, country: "US", title: name, url: it.u, price: it.p, currency: it.c, available: it.a,
      score: sc, match: sc >= 0.75 ? "good" : "loose", pack: packSize(name) });
  }
  return out.sort((a, b) => b.score - a.score || a.price - b.price).slice(0, limit * 3);
}
