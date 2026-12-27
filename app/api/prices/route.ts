import { NextResponse } from "next/server";
import { fromCatalog } from "@/lib/catalog";
import { getCategory, SHOP_NAMES } from "@/lib/catalogLoad";
import { SHOPS, finish, parseShopify, parseWoo, rulesFor, wooTerms, type Candidate, type Shop } from "@/lib/prices";

// Server side only: browsers cannot call shop sites directly (CORS), and this keeps the shop list in one place.
// Only the part search text and a currency code leave this server. Nothing about the user does.
export const dynamic = "force-dynamic";

const HOUR = 3600_000;
const TTL = 6 * HOUR, FX_TTL = 12 * HOUR;
const cache = new Map<string, { at: number; data: unknown }>();
let fx: { at: number; rates: Record<string, number> } | null = null;
const hits = new Map<string, number[]>();

function limited(ip: string) {
  const now = Date.now(), win = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  win.push(now); hits.set(ip, win);
  if (hits.size > 5000) hits.clear();
  return win.length > 400;                                        // 400 shop lookups per 10 minutes per client
}

async function getRates(): Promise<Record<string, number> | null> {
  if (fx && Date.now() - fx.at < FX_TTL) return fx.rates;
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(6000) });
    const j: any = await r.json();
    if (j?.result === "success" && j.rates?.USD === 1) { fx = { at: Date.now(), rates: j.rates }; return fx.rates; }
  } catch {}
  return fx?.rates ?? null;
}

async function getJson(url: string): Promise<any | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { "user-agent": "drone-builder-price-lookup", accept: "application/json" } });
    if (!r.ok) return null;
    const text = await r.text();
    return text.length > 2_000_000 ? null : JSON.parse(text);
  } catch { return null; }
}

async function searchShop(shop: Shop, q: string, part: string): Promise<Candidate[]> {
  const rules = rulesFor(part, q);
  if (shop.kind === "woo") {
    // WooCommerce search needs every word to match, so run a few narrower searches and merge them
    const lists = await Promise.all(wooTerms(q).map((t) => getJson(`${shop.base}/wp-json/wc/store/v1/products?per_page=40&search=${encodeURIComponent(t)}`)));
    return parseWoo(shop, q, lists.flatMap((l) => (Array.isArray(l) ? l : [])), rules);
  }
  const j = await getJson(`${shop.base}/search/suggest.json?q=${encodeURIComponent(q)}&resources%5Btype%5D=product&resources%5Blimit%5D=8`);
  return j ? parseShopify(shop, q, j, rules) : [];
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const to = (searchParams.get("to") ?? "USD").toUpperCase();
  const part = searchParams.get("part") ?? "";
  const prefer = searchParams.get("prefer") === "BD" ? "BD" : undefined;
  if (!/^[a-z0-9 .\-"]{2,80}$/.test(q) || !/^[A-Z]{3}$/.test(to) || !/^[a-z]{0,12}$/.test(part)) return NextResponse.json({ error: "bad query" }, { status: 400 });

  const key = `${q}|${to}|${part}|${prefer ?? ""}`, hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return NextResponse.json(hit.data, { headers: { "x-cache": "hit" } });   // cached answers are free

  // only lookups that hit the shops count toward the limit
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (limited(ip)) return NextResponse.json({ error: "too many lookups, try again in a few minutes" }, { status: 429, headers: { "retry-after": "120" } });

  const [lists, rates] = await Promise.all([Promise.all(SHOPS.map((s) => searchShop(s, q, part))), getRates()]);
  // the stored catalog (many more shops and heavy-lift parts) joins the live shop answers; duplicates by link are dropped
  const seen = new Set<string>(), all = [...lists.flat(), ...fromCatalog((await getCategory(part === "wiremotor" ? "wire" : part)).rows, SHOP_NAMES, part, q)].filter((c) => !seen.has(c.url) && seen.add(c.url));
  const results = finish(all, to, rates, prefer).slice(0, 6);
  const data = { query: q, to, results, fetchedAt: new Date().toISOString(), shops: SHOPS.map((s) => s.name) };
  // an empty answer is not cached long: a shop may have been down
  cache.set(key, { at: results.length ? Date.now() : Date.now() - TTL + 5 * 60_000, data });
  if (cache.size > 500) cache.clear();
  return NextResponse.json(data);
}
