/** Published motor specifications (not measurements), from github.com/marc-frank/motor-database (MIT), slimmed to FPV and multirotor motors. */
export type SpecRow = {
  m: string; n: string; u: string | null;
  kv: number | null; st: string | null; s: [number, number] | null;
  g: number | null; ir: number | null; ic: number | null; ip: number | null; mt: number | null; usd: number | null;
};
type Raw = Record<string, string | undefined>;

export function parseNum(v: string | undefined | null): number | null {
  if (v == null || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
/** A positive measurement; zero means the shop left the field at its default. */
const pos = (v: string | undefined | null) => { const n = parseNum(v); return n != null && n > 0 ? n : null; };
export function parseCells(v: string | undefined | null): [number, number] | null {
  const m = (v ?? "").match(/^\s*(\d{1,2})\s*(?:-\s*(\d{1,2}))?\s*$/);
  if (!m) return null;
  const a = +m[1], b = m[2] ? +m[2] : a;
  return a <= b ? [a, b] : [b, a];
}
export const isDroneMotor = (app: string | undefined | null) => (app ?? "").split(",").some((a) => ["FPV Drone", "Multirotor"].includes(a.trim()));
export function statorCode(d: number | null, h: number | null): string | null {
  if (d == null || h == null || d < 1 || h < 1 || h > 99) return null;
  return `${Math.round(d)}${String(Math.round(h)).padStart(2, "0")}`;
}

export function slimMotor(r: Raw): SpecRow | null {
  if (!isDroneMotor(r.Application) || !r.Name?.trim() || !r.Manufacturer?.trim()) return null;
  const link = r.Link?.trim() ?? "";
  return {
    m: r.Manufacturer.trim(), n: r.Name.trim(), u: /^https?:\/\//i.test(link) ? link : null,
    kv: parseNum(r["KV (RPM/V)"]), st: statorCode(parseNum(r["Stator Diameter (mm)"]), parseNum(r["Stator Height (mm)"])), s: parseCells(r["Cell Count (S)"]),
    g: pos(r["Weight (incl. Cable) (g)"]), ir: pos(r["Internal Resistance (mΩ)"]), ic: pos(r["Continuous Current (A)"]), ip: pos(r["Peak Current (A)"]),
    mt: parseNum(r["Mounting Pattern Diameter (mm)"]), usd: parseNum(r["Price ($)"]),
  };
}

const norm = (s: string) => s.toLowerCase().replace(/\bkv\s?(\d{2,5})\b/g, "$1kv");
export function filterSpecs(rows: SpecRow[], f: { q: string; st: string; mfr: string }): SpecRow[] {
  const words = norm(f.q).split(/\s+/).filter(Boolean);
  return rows.filter((r) => {
    if (f.mfr && r.m !== f.mfr) return false;
    if (f.st && r.st !== f.st) return false;
    const hay = norm(`${r.m} ${r.n} ${r.kv != null ? r.kv + "kv" : ""}`);
    return words.every((w) => hay.includes(w));
  });
}

function medianBy(rows: SpecRow[], key: "g" | "ir", minCount: number): Record<string, number> {
  const by: Record<string, number[]> = {};
  for (const r of rows) { const v = r[key]; if (r.st && v != null) (by[r.st] ??= []).push(v); }
  const out: Record<string, number> = {};
  for (const [st, v] of Object.entries(by)) {
    if (v.length < minCount) continue;
    v.sort((a, b) => a - b);
    const mid = v.length >> 1;
    out[st] = Math.round((v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2) * 10) / 10;
  }
  return out;
}
/** Median published weight (g, with cable) per stator code, for stators with at least `minCount` weights. Used as the "typical motor" of a size class. */
export const medianWeightByStator = (rows: SpecRow[], minCount = 5) => medianBy(rows, "g", minCount);
/** Median published internal resistance (mΩ) per stator code. Used as the typical winding resistance of a size class. */
export const medianIrByStator = (rows: SpecRow[], minCount = 5) => medianBy(rows, "ir", minCount);

/** Search for the builder's motor picker: only motors with a KV (the picker sets it), best matches first, at most `limit`. */
export function searchSpecs(rows: SpecRow[], q: string, limit: number): SpecRow[] {
  const query = q.toLowerCase().trim();
  const first = norm(query).split(/\s+/).filter(Boolean)[0] ?? "";
  const rank = (r: SpecRow) => (first && norm(r.n).startsWith(first) ? 0 : 2) + (r.g != null ? 0 : 1);
  return filterSpecs(rows.filter((r) => r.kv != null), { q: query, st: "", mfr: "" })
    .map((r, i) => ({ r, i, k: rank(r) })).sort((a, b) => a.k - b.k || a.i - b.i).slice(0, Math.max(0, limit)).map((x) => x.r);
}
