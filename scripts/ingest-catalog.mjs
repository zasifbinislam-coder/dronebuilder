// Builds data/catalog.json (the offline copy) from shops' public product lists.
//   npm run catalog:ingest              all shops, a few minutes (about 1 request per second per shop)
//   node scripts/ingest-catalog.mjs --only=irlock    refetch one shop, keep the rest
//   node scripts/ingest-catalog.mjs --refilter       re-apply the clean-up rules to the stored file
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { INGEST_SHOPS, getFx, ingestShop, isPart } from "../lib/ingest.ts";

const file = new URL("../data/catalog.json", import.meta.url);
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const load = () => JSON.parse(readFileSync(file, "utf8"));
const save = (c) => { mkdirSync(new URL("../data/", import.meta.url), { recursive: true }); writeFileSync(file, JSON.stringify(c)); };

if (process.argv.includes("--refilter")) {
  const c = load(), before = c.items.length;
  c.items = c.items.filter((i) => i.s === "manual" || isPart(i.n, i.k));
  save(c); console.log(`kept ${c.items.length} of ${before}`);
} else {
  const fx = await getFx(), report = [];
  let old = { items: [] };
  try { old = load(); } catch {}
  let items = old.items;
  for (const shop of INGEST_SHOPS.filter((s) => !ONLY || s.id === ONLY)) {
    const { rows, read, error } = await ingestShop(shop, fx);
    report.push(`${shop.name}: ${read} products read, ${rows.length} rows${error ? `  (stopped: ${error})` : ""}`);
    if (rows.length) items = [...items.filter((i) => i.s !== shop.id), ...rows];   // a shop that returned nothing keeps its old rows
  }
  const manual = JSON.parse(readFileSync(new URL("../data/catalog-manual.json", import.meta.url), "utf8"));   // parts no shop lists: each needs a source URL
  items = [...items.filter((i) => i.s !== "manual"), ...manual.map((m) => ({ ...m, s: "manual" }))];
  save({ generatedAt: new Date().toISOString(), items });
  const by = {}; for (const i of items) by[i.k] = (by[i.k] ?? 0) + 1;
  console.log(report.join("\n")); console.log("total", items.length, by);
}
