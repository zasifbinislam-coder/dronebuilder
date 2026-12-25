import type { SpecRow } from "./motorSpecs";

/** Joins a shop's motor listing to the maker-published spec row, by KV and model name. A wrong spec is worse than none, so doubtful cases return null. */
type Entry = { name: string; maker: string; row: SpecRow };
export type SpecIndex = Map<number, Entry[]>;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const LONG_NAME = 7; // a model name this long is specific enough to match without the maker in the title

export function buildSpecIndex(rows: SpecRow[]): SpecIndex {
  const idx: SpecIndex = new Map();
  for (const row of rows) {
    const name = norm(row.n);
    if (row.kv == null || name.length < 4) continue;
    (idx.get(row.kv) ?? idx.set(row.kv, []).get(row.kv)!).push({ name, maker: norm(row.m), row });
  }
  return idx;
}

export function matchSpec(idx: SpecIndex, title: string, kv: number | null | undefined): SpecRow | null {
  const t = norm(title);
  if (!t || kv == null) return null;
  let top = 0, best: SpecRow[] = [];
  for (const e of idx.get(kv) ?? []) {
    if (!t.includes(e.name)) continue;
    const makerIn = e.maker.length >= 3 && t.includes(e.maker);
    if (!makerIn && e.name.length < LONG_NAME) continue;
    const score = e.name.length + (makerIn ? 5 : 0);
    if (score > top) { top = score; best = [e.row]; } else if (score === top) best.push(e.row);
  }
  if (!best.length) return null;
  const same = best.every((r) => r.g === best[0].g && r.ir === best[0].ir && r.ip === best[0].ip && r.mt === best[0].mt);
  return same ? best[0] : null;
}

/** One line of the numbers a maker published for a motor; empty when none. */
export function specLine(r: SpecRow): string {
  return [r.g != null && `${r.g} g`, r.ir != null && `${r.ir} mΩ`, r.ip != null && `peak ${r.ip} A`, r.mt != null && `${r.mt} mm mount`].filter(Boolean).join(" · ");
}
