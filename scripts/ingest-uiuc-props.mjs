// Builds data/prop-static.json (derived static Ct, Cp and figure of merit) from an unzipped UIUC Propeller Database.
//   curl -LO https://m-selig.ae.illinois.edu/props/download/UIUC-propDB.zip && unzip UIUC-propDB.zip -d uiuc
//   npm run props:ingest -- uiuc/UIUC-propDB
// Only derived numbers are stored, not the raw files. Cite the database as the authors ask (see lib/propData.ts).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseStaticFile } from "../lib/propData.ts";

const root = process.argv[2];
if (!root) { console.error("Usage: npm run props:ingest -- <path to the unzipped UIUC-propDB folder>"); process.exit(1); }

const items = [], seen = new Set();
for (const vol of readdirSync(root).filter((d) => /^volume-\d+$/.test(d)).sort()) {
  const dir = join(root, vol, "data");
  for (const f of readdirSync(dir).filter((n) => /_static.*\.txt$/i.test(n)).sort()) {
    const p = parseStaticFile(f, readFileSync(join(dir, f), "utf8"));
    if (!p) continue;
    if (seen.has(p.id)) { // several runs of one prop: keep the first, names are not unique across runs
      let k = 2; while (seen.has(`${p.id}#${k}`)) k++; p.id = `${p.id}#${k}`;
    }
    seen.add(p.id); items.push(p);
  }
}
items.sort((a, b) => a.D - b.D || a.P - b.P || a.id.localeCompare(b.id));
const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
const out = {
  generatedAt: new Date().toISOString(),
  source: "https://m-selig.ae.illinois.edu/props/propDB.html",
  citation: "J.B. Brandt, R.W. Deters, G.K. Ananda, O.D. Dantsker, M.S. Selig, UIUC Propeller Database, Vols 1-4, University of Illinois at Urbana-Champaign.",
  note: "Static (zero airspeed) coefficients, median of the points at or above half the top RPM. Figure of merit = sqrt(2/pi) * Ct^1.5 / Cp.",
  items: items.map((p) => ({ ...p, ct: round(p.ct, 4), cp: round(p.cp, 4), fm: round(p.fm, 3) })),
};
writeFileSync(new URL("../data/prop-static.json", import.meta.url), JSON.stringify(out));
console.log(`${items.length} props written`);

// Median static Ct and Cp of props near a set of sizes, for the thrust model (pitch does not predict them in this data: R squared is about 0.02).
const med = (v) => { const a = [...v].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const grid = [];
for (const D of [2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 30]) {
  const near = items.filter((p) => p.D >= D * 0.75 && p.D < D * 1.35);
  if (near.length >= 3) grid.push({ D, ct: round(med(near.map((p) => p.ct)), 4), cp: round(med(near.map((p) => p.cp)), 4), n: near.length });
}
writeFileSync(new URL("../data/prop-coeffs.json", import.meta.url), JSON.stringify({ source: out.source, citation: out.citation, grid }));
console.log("coefficient grid:", grid.map((g) => `${g.D}\" ct ${g.ct} cp ${g.cp} (n=${g.n})`).join("; "));
