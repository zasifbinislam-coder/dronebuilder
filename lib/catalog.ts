import { decodeEntities, rulesFor, score, packSize, type Candidate } from "./prices";

export type { Row as CatItem } from "./ingest";
import type { Row } from "./ingest";

/** A part must be rated for the build. A title that never states its amps / cells / capacity cannot be trusted for a big build. */
export function specFits(part: string, query: string, sp: Row["sp"]): boolean {
  if (part === "esc") {
    const want = Number(query.match(/(\d+)\s*a\b/i)?.[1]);
    if (want >= 40 && (sp.amps == null || sp.amps < want * 0.9)) return false;
    const S = Number(query.match(/\b(\d+)s\b/i)?.[1]);
    if (S >= 8) {                                                       // a big build needs an ESC that says it takes this many cells
      if (sp.cells == null) return false;
      const c = Array.isArray(sp.cells) ? sp.cells : [sp.cells, sp.cells];
      if (S < c[0] || S > c[1]) return false;
    }
  }
  if (part === "battery") {
    const cells = Number(query.match(/\b(\d+)s\b/i)?.[1]), mah = Number(query.match(/(\d+)\s*mah/i)?.[1]);
    const c = sp.cells == null ? null : Array.isArray(sp.cells) ? sp.cells : [sp.cells, sp.cells];
    if (cells && c && (cells < c[0] || cells > c[1])) return false;
    if (mah >= 10000 && (sp.mah == null || sp.mah < mah * 0.5)) return false;
  }
  return true;
}

/** Catalog rows matching a part search, as price candidates (same rules and scoring as the live shop search). */
export function fromCatalog(rows: Row[], names: Record<string, string>, part: string, query: string, limit = 8): Candidate[] {
  const rules = rulesFor(part, query), cat = part === "wiremotor" ? "wire" : part;
  if (!rules) return [];
  const out: Candidate[] = [];
  for (const it of rows) {
    if (it.k !== cat || it.p == null || it.p <= 0) continue;
    const name = decodeEntities(it.n);
    if (!rules.need.test(name) || rules.avoid.test(name)) continue;
    const sc = rules.score ? rules.score(name) : score(query, name);
    if (sc < 0.5) continue;
    if (!specFits(part, query, it.sp)) continue;
    out.push({ shop: names[it.s] ?? it.s, country: "US", title: name, url: it.u, price: it.p, currency: it.c, available: it.a,
      score: sc, match: sc >= 0.75 ? "good" : "loose", pack: packSize(name) });
  }
  return out.sort((a, b) => b.score - a.score || a.price - b.price).slice(0, limit * 3);
}
