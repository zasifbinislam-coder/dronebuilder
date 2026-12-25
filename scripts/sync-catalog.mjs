// Pushes data/catalog.json into the Supabase catalog table (first fill, or after `npm run catalog:ingest`).
//   npm run catalog:sync
// Needs NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and CATALOG_SYNC_SECRET (from .env.local or the shell).
import { readFileSync, existsSync } from "node:fs";
import { pushShop } from "../lib/catalogDb.ts";

const envFile = new URL("../.env.local", import.meta.url);
if (existsSync(envFile)) for (const l of readFileSync(envFile, "utf8").split("\n")) { const m = l.match(/^([A-Z0-9_]+)=(.*)$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, ""); }
const secret = process.env.CATALOG_SYNC_SECRET;
if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || !secret) { console.error("Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY / CATALOG_SYNC_SECRET. Run `npm run catalog:secret` first."); process.exit(1); }

const items = JSON.parse(readFileSync(new URL("../data/catalog.json", import.meta.url), "utf8")).items;
const byShop = {}; for (const i of items) (byShop[i.s] ??= []).push(i);
for (const [shop, rows] of Object.entries(byShop)) {
  try { const r = await pushShop(secret, shop, rows, { complete: shop !== "manual" }); console.log(`${shop}: ${r.saved} rows saved${r.removedStale ? ", stale rows removed" : ""}`); }
  catch (e) { console.error(`${shop}: FAILED ${e.message}`); process.exitCode = 1; }
}
