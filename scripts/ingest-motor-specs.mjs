// Builds data/motor-specs.json from the MIT-licensed marc-frank/motor-database (published specs, not measurements).
//   npm run motors:ingest            downloads https://marc-frank.github.io/motor-database/database.json
//   npm run motors:ingest -- FILE    uses a local copy instead
import { readFileSync, writeFileSync } from "node:fs";
import { slimMotor, medianWeightByStator, medianIrByStator } from "../lib/motorSpecs.ts";

const URL_ = "https://marc-frank.github.io/motor-database/database.json";
const arg = process.argv[2];
let raw;
if (arg) raw = JSON.parse(readFileSync(arg, "utf8"));
else { const r = await fetch(URL_, { headers: { "user-agent": "drone-builder-catalog (personal project)" } }); if (!r.ok) throw new Error(`${r.status} ${URL_}`); raw = await r.json(); }
if (!Array.isArray(raw)) throw new Error("database.json is not an array");

const seen = new Set(), items = [];
for (const r of raw) {
  const s = slimMotor(r); if (!s) continue;
  const key = `${s.m}|${s.n}|${s.kv}|${s.s?.join("-")}`.toLowerCase(); // one row per KV version
  if (seen.has(key)) continue; seen.add(key); items.push(s);
}
items.sort((a, b) => a.m.localeCompare(b.m) || a.n.localeCompare(b.n) || (a.kv ?? 0) - (b.kv ?? 0));
const out = {
  generatedAt: new Date().toISOString(),
  source: "https://github.com/marc-frank/motor-database",
  licence: "MIT, Copyright (c) 2024 Marc Frank. Values are manufacturers' published specifications, not independent measurements.",
  items,
};
writeFileSync(new URL("../data/motor-specs.json", import.meta.url), JSON.stringify(out));
console.log(`${raw.length} rows read, ${items.length} FPV/multirotor motors written`);

// typical motor weight per stator size: lets the builder adjust its weight estimate when you pick a heavier or lighter motor
const typical = medianWeightByStator(items, 5);
writeFileSync(new URL("../data/motor-weight-by-stator.json", import.meta.url), JSON.stringify(typical));
console.log(`${Object.keys(typical).length} stator sizes with a typical weight`);
const typicalIr = medianIrByStator(items, 5);
writeFileSync(new URL("../data/motor-ir-by-stator.json", import.meta.url), JSON.stringify(typicalIr));
console.log(`${Object.keys(typicalIr).length} stator sizes with a typical resistance`);
