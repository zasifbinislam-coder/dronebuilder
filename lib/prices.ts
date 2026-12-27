import { z } from "zod";
import type { BuildResult } from "./types";
import type { PartLine } from "./parts";

type R = BuildResult & Record<string, any>;

/** Shops searched for prices. Each must expose Shopify's public storefront search. Currency is the shop's own. */
export interface Shop { id: string; name: string; base: string; currency: string; country: "BD" | "US"; kind: "shopify" | "woo" }
export const SHOPS: Shop[] = [
  // Bangladesh. Only shops whose robots.txt allows this and that publish a product API are listed.
  // (BDTronics and DroneFly BD disallow /search in robots.txt, so they are deliberately not searched.)
  { id: "rcbd", name: "RCShop BD", base: "https://www.rcshopbd.com", currency: "BDT", country: "BD", kind: "woo" },
  { id: "rdq", name: "RaceDayQuads", base: "https://www.racedayquads.com", currency: "USD", country: "US", kind: "shopify" },
  { id: "rr", name: "Rotor Riot", base: "https://rotorriot.com", currency: "USD", country: "US", kind: "shopify" },
];

export interface Candidate {
  shop: string; country: "BD" | "US"; title: string; url: string; price: number; currency: string; available: boolean;
  score: number; match: "good" | "loose";
  /** how many pieces the listed price buys (a 4-pack of props is 4) */
  pack: number;
}

/** Pack size from a title: "4 Pack", "Set of 4", "(4pcs)". 1 when not stated. */
export function packSize(title: string): number {
  const m = title.match(/\bset of (\d{1,3})\b|\b(\d{1,3})\s*-?\s*(?:pack|pcs|pc|pieces)\b/i);
  const n = m ? Number(m[1] ?? m[2]) : 1;
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : 1;
}

// ---- what to search for, per part ---------------------------------------------------------------------------
/** Search text for a part, built only from its spec. Returns null when the part is not sold separately. */
export function queryFor(part: PartLine, R: R): string | null {
  const first = (x: unknown) => String(x ?? "").split(/[\s(,/]/)[0];
  const mah = Math.round(R.ah * 1000);
  switch (part.id) {
    case "motor": {
      const st = first(R.stat);
      // big builds give a class ("100xx", "22xx-28xx"), not a size: search by KV alone and let you judge
      return /^\d{4}$|^\d{4}\.\d$/.test(st) ? `${st} ${R.kv}kv motor` : `${R.kv}kv motor`;
    }
    case "prop": return `${R.D} inch propeller`;
    case "esc": if (R.D >= 12) return `${R.esc}a ${R.S}s esc`; return part.qty > 1 ? `${R.esc}a esc` : `${R.esc}a 4in1 esc`;
    case "fc": { if (R.D >= 12) return "pixhawk flight controller"; if (R.D < 3.2) return "aio flight controller"; const m = String(R.fc).match(/\b(F\d{3}|H\d{3}|G\d{3})\b/i); return m ? `${m[1]} flight controller` : `flight controller`; }
    case "battery": return `${R.S}s ${mah}mah lipo battery`;
    case "connector": { if (R.D >= 12 && /\b(AS\d+|QS\d)/i.test(String(R.conn))) return "as150 connector"; const m = String(R.conn).match(/\b(XT\d+|AS\d+|EC\d|BT2\.0|A30|JST)/i); return m ? `${m[1]} connector` : null; }
    case "wire": return `${R.awgB}awg silicone wire`;
    case "wiremotor": return `${R.awgM}awg silicone wire`;               // the gauge helps when a title has it, and is not required when it does not
    case "cap": { const uf = String(R.capU).match(/\d+/)?.[0]; return uf ? `${uf}uf ${R.capV}v capacitor` : `${R.capV}v capacitor`; }
    case "frame": return R.D >= 12 ? `${R.N} axis frame ${Math.round(R.W)}mm` : `${R.D} inch frame`;
    case "pdb": return /none/i.test(String(R.pdb)) ? null : R.D >= 12 ? `${R.S}s ${Math.max(60, Math.ceil(1.25 * R.Ih / 10) * 10)}a power module` : "power distribution board";
    case "bec": return null;                                   // built into the FC / ESC / PDB
    default: return null;
  }
}

// ---- what a title must (not) say, per part ---------------------------------------------------------------
export interface Rules { need: RegExp; avoid: RegExp; score?: (title: string) => number }
const COMMON = /\b(bnf|rtf|pnp|goggles?|antenna|gift card)\b/i;
const RULES: Record<string, Rules> = {
  motor: { need: /motor/i, avoid: new RegExp(COMMON.source + "|\\b(kit|stack|frame|bell|guard|mount|screws?|drone)\\b", "i") },
  prop: { need: /prop/i, avoid: new RegExp(COMMON.source + "|\\b(guards?|ducted|motors?|frame|kit|mount|adapter|nut|saver|drone)\\b", "i") },
  esc: { need: /\b(esc|speed controller|4in1|4-in-1)\b/i, avoid: new RegExp(COMMON.source + "|\\b(frame|props?|propeller|flight controller|fc|fpv|camera|vtx|video|add-?ons?|powercube|blowout|wing layer|connection|cables?|harness)\\b", "i") },
  fc: { need: /flight controller|\bfc\b|\bstack\b|\baio\b/i, avoid: new RegExp(COMMON.source + "|\\b(frame|props?|propeller|camera|dampers?|dampeners?|cables?|saver|capacitors?|connection|gps|mounts?|holders?|brackets?|plates?|cases?|covers?)\\b", "i") },
  battery: { need: /lipo|li-?po|li-?ion|lihv|battery/i, avoid: new RegExp(COMMON.source + "|\\b(charger|bag|strap|pad|holder|adapter|tester|alarm|checker|kit|transmitters?|radio|taranis|horus|frsky|remote)\\b", "i") },
  connector: { need: /xt\d+|ec\d|jst|connector|plug/i, avoid: new RegExp(COMMON.source + "|\\b(battery|lipo|drone|adapter|pdb|bec|distribution)\\b", "i") },
  wire: { need: /silicone.*(wire|cable)|(wire|cable).*silicone/i, avoid: new RegExp(COMMON.source + "|\\b(protectors?|strippers?|cutters?|tools?|sleeves?|wrap|kit|drone|motors?)\\b", "i") },
  cap: { need: /capacitor|\bcap\b/i, avoid: COMMON },
  frame: { need: /frame/i, avoid: new RegExp(COMMON.source + "|\\b(guards?|props?|propeller|canopy|camera mount|drone|replacement|spares?|panels?|upgrade|arm set|(top|bottom|side) plates?)\\b", "i") },
  pdb: { need: /pdb|power distribution|distribution board/i, avoid: COMMON },
};
/** Rules for a part id. The AIO ban on flight controllers is lifted only when the search asked for an AIO. */
export function rulesFor(part: string, query: string): Rules | null {
  if (part === "wiremotor") part = "wire";                    // same product, a different gauge
  const r = RULES[part];
  if (!r) return null;
  if (part === "pdb" && /power module/i.test(query)) return { need: /power module|power distribution|\bpdb\b/i, avoid: new RegExp(COMMON.source + "|ubec|regulator|step-?down|splitter|filter|usb|brick|supply", "i"), score: pmScore(query) };
  if (part === "frame" && /\d axis frame/i.test(query)) return { need: /^(?=.*(frame|hexacopter|octocopter|quadcopter|agri\w* drone|sprayer drone))(?=.*(heavy|agri|industrial|payload|\d+\s?kg|\d+\s?l\b|sprayer|\b1[5-9]\d\d\s?mm|\b[2-9]\d{3}\s?mm))/i, avoid: new RegExp(COMMON.source + "|fpv|joints?|clamps?|tubes?|motor mounts?|standoffs?|arm only|landing|gimbal|propellers?|spare|screws?|plates?|brackets?|seat|accessor", "i"), score: frameScore(query) };
  if (part === "connector" && /^as150 /i.test(query)) return { need: /as150|as300|qs8/i, avoid: new RegExp(COMMON.source + "|battery|lipo|drone|adapter|pdb|bec|distribution|mount|seat|holder|clamp|tube|clip|base|station|protector|filter|module|solder", "i"), score: () => 0.6 };
  if (part === "wire") { const g = Number(query.match(/(\d+)\s*awg/i)?.[1]); if (g && g <= 12) return { need: r.need, avoid: new RegExp(r.avoid.source + "|xt\\d+|jst|dean|bullet|pre-?crimped|\\bset\\b|\\bpack\\b|\\d+\\s?pcs|precut|leads?", "i"), score: wireScore(g) }; }
  if (part === "esc" && Number(query.match(/\b(\d+)s\b/i)?.[1]) >= 8) {
    const S = Number(query.match(/\b(\d+)s\b/i)?.[1]);
    const A = Number(query.match(/(\d+)\s*a\b/i)?.[1]);
    // cells must fit; a title that states them is better; amps from the wanted to 1.5x the wanted is a good match (a 200A ESC for a 100A need is not)
    return { ...r, score: (t) => {
      const m = t.match(/(\d{1,2})\s*[-–~]\s*(\d{1,2})\s?s\b/i), a = Number(t.match(/\b(\d{2,3})\s?a\b/i)?.[1]);
      if (m && (S < Number(m[1]) || S > Number(m[2]))) return 0;
      return 0.5 + (m ? 0.2 : 0) + (!A ? 0.3 : a >= A && a <= A * 1.5 ? 0.3 - 0.1 * ((a - A) / A / 0.5) : 0);
    } };
  }
  if (part === "cap") return { ...r, score: capScore(query) };
  if (part === "fc" && /pixhawk/i.test(query)) return { need: /pixhawk|cube ?orange|cube ?black|cubepilot cube|\bpx4\b/i, avoid: new RegExp(r.avoid.source + "|\\b(chip|stack|bumpers?|donor|untested|splitter|can|bus|baseboard|node|lan|switch|eth|ethernet|cm4|carrier|breakout|adapter|power|module|antenna|telemetry|rtk)\\b|cubenode|cubelan|baseboard|acfly|no apm", "i") };
  if (part === "fc" && !/\baio\b/i.test(query)) return { need: r.need, avoid: new RegExp(r.avoid.source + "|\\baio\\b", "i") };
  return r;
}

const cellRange = (t: string): [number, number] | null => { const m = t.match(/(\d{1,2})\s*[-–~]\s*(\d{1,2})\s?s\b/i) ?? t.match(/\b()(\d{1,2})s\b/i); return m ? [Number(m[1] || m[2]), Number(m[2])] : null; };
/** A power module for a big build must not be rated below the pack's cells or the wanted amps; a title that states both fits best. */
export function pmScore(query: string): (title: string) => number {
  const S = Number(query.match(/\b(\d+)s\b/i)?.[1]), A = Number(query.match(/(\d+)\s*a\b/i)?.[1]);
  return (t) => {
    const c = cellRange(t), a = Number(t.match(/\b(\d{2,3})\s?a\b/i)?.[1]);
    if (c && S > c[1]) return 0;
    if (a && A && a < A * 0.9) return 0;
    return c && a ? 1 : 0.6;
  };
}
/** A frame must have the wanted number of arms. Its wheelbase is rarely in the title, so it is only loose unless it states one near the wanted. */
export function frameScore(query: string): (title: string) => number {
  const N = Number(query.match(/(\d+) axis/i)?.[1]), W = Number(query.match(/(\d+)mm/i)?.[1]);
  const arms = N === 4 ? /4.?axis|quad|\bx4\b/i : N === 6 ? /6.?axis|hexa|\bx6\b/i : N === 8 ? /8.?axis|octo|\bx8\b/i : /./;
  return (t) => {
    if (!arms.test(t)) return 0;
    const wb = Number(t.match(/\b(\d{3,4})\s?mm\s+wheelbase|wheelbase\s*(?:of\s*)?(\d{3,4})/i)?.slice(1).find(Boolean));
    return wb && W ? (Math.abs(wb - W) / W <= 0.15 ? 1 : 0) : 0.6;
  };
}

/** Thick wire (6-12 AWG) must state its gauge, and it must be as thick as wanted (a lower AWG number is thicker), at most 4 AWG thicker. */
export function wireScore(want: number): (title: string) => number {
  return (title) => {
    const gs = [...norm(decodeEntities(title)).matchAll(/(\d{1,2})\s?awg|awg\s?(\d{1,2})/g)].map((m) => Number(m[1] ?? m[2]));
    return gs.length && gs.every((g) => g <= want && g >= want - 4) ? 1 : 0;
  };
}

/** A capacitor only has to be big enough: at least the wanted uF (up to 4x) and at least the wanted volts. */
export function capScore(query: string): (title: string) => number {
  const uf = Number(query.match(/(\d+(?:\.\d+)?)\s*uf/i)?.[1]), v = Number(query.match(/(\d+)\s*v\b/i)?.[1]);
  return (title) => {
    const t = decodeEntities(title).replace(/[µμ]/g, "u");
    const tu = Number(t.match(/(\d+(?:\.\d+)?)\s*uf/i)?.[1]), tv = Number(t.match(/(\d+)\s*v\b/i)?.[1]);
    // a high-voltage build needs a stated rating that is high enough, and not a wire lead with a tiny cap on it or a multi-pack
    if (Number.isFinite(v) && v >= 80 && (!Number.isFinite(tv) || tv < v || /\bwire\b|xt\d+|cable|\d+\s?pcs?\b/i.test(t))) return 0;
    if (!Number.isFinite(uf) || !Number.isFinite(tu)) return 0.5;
    const okUf = tu >= uf && tu <= uf * 4, okV = !Number.isFinite(v) || !Number.isFinite(tv) || tv >= v;
    return okUf && okV ? 1 : 0.5;
  };
}

// ---- matching -----------------------------------------------------------------------------------------------
/** Decode the few HTML entities shop APIs leave in titles (&#38; &#8243; &amp; ...). */
export function decodeEntities(t: string): string {
  return t.replace(/&#(\d{1,5});/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&#x([0-9a-f]{1,5});/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(amp|quot|apos|lt|gt|nbsp);/g, (_, n) => ({ amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " } as Record<string, string>)[n]);
}
const norm = (s: string) => s.toLowerCase().replace(/\u2161/g, "ii").replace(/\u2160/g, "i")
  .replace(/\bkv\s?(\d{2,5})\b/g, "$1kv")                                     // "KV130" is the same as "130KV"
  .replace(/(\d+(?:\.\d+)?)\s*(?:inch(?:es)?|in\b|"|”|″)/g, "$1in")
  .replace(/(?<![a-z\d.])(\d{1,2}(?:\.\d)?)\s*x\s*\d(?:\.\d)?(?!\d)/g, "$1in x")     // 5x4.3x3 props: the first number is the diameter
  .replace(/(\d+)\s*(kv|mah|uf|awg|v|a|s)\b/g, "$1$2")
  .replace(/4\s*-?\s*in\s*-?\s*1/g, "4in1");
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// A token that starts with a digit may follow a letter (V2207, AM60A, x5in) but never another digit or a dot (16s, 3.5in).
const hasTok = (hay: string, tok: string) => new RegExp(`${/^\d/.test(tok) ? "(?<![0-9.])" : "(?<![a-z0-9.])"}${esc(tok)}(?![a-z0-9])`).test(hay);

/** Share of the query's numeric tokens (2207, 1850kv, 6s, ...) that appear in the product title. */
export function score(query: string, title: string): number {
  const all = norm(query).split(/\s+/).filter((t) => /\d/.test(t));
  const hay = norm(title);
  // wire gauge is listed as a variant by many shops, so a title without it is not penalised, one with it is rewarded
  const soft = all.filter((t) => /awg$/.test(t)), toks = all.filter((t) => !/awg$/.test(t));
  if (!toks.length) return soft.length && soft.every((t) => hasTok(hay, t)) ? 1 : 0.5;
  return toks.filter((t) => hasTok(hay, t)).length / toks.length;
}

// ---- parsing a Shopify suggest.json response (untrusted) ------------------------------------------------------
const Product = z.object({
  title: z.string().max(300), url: z.string().max(500), price: z.union([z.string(), z.number()]), available: z.boolean().optional(),
}).passthrough();
const Body = z.object({ resources: z.object({ results: z.object({ products: z.array(z.unknown()).max(50) }) }) });

export function parseShopify(shop: Shop, query: string, json: unknown, rules?: Rules | null): Candidate[] {
  const b = Body.safeParse(json);
  if (!b.success) return [];
  const out: Candidate[] = [];
  for (const raw of b.data.resources.results.products) {
    const p = Product.safeParse(raw);
    if (!p.success) continue;
    const price = Number(p.data.price);
    if (!Number.isFinite(price) || price <= 0 || price > 1e6) continue;
    if (!p.data.url.startsWith("/products/")) continue;                     // only product pages on the shop's own domain
    if (rules && (!rules.need.test(p.data.title) || rules.avoid.test(p.data.title))) continue;   // wrong kind of product
    const sc = rules?.score ? rules.score(p.data.title) : score(query, p.data.title);
    if (sc < 0.5) continue;
    out.push({ shop: shop.name, country: shop.country, title: p.data.title, url: shop.base + p.data.url.split("?")[0], price, currency: shop.currency,
      available: p.data.available !== false, score: sc, match: sc >= 0.75 ? "good" : "loose", pack: packSize(p.data.title) });
  }
  return out;
}

/** Best first: good matches before loose, in stock before sold out, then cheapest. */
export function rank(c: Candidate[]): Candidate[] {
  return [...c].sort((a, b) => (Number(b.match === "good") - Number(a.match === "good")) || (Number(b.available) - Number(a.available)) || a.price - b.price);
}

// ---- currency -----------------------------------------------------------------------------------------------
/** rates: units of each currency per 1 USD. */
export function convert(amount: number, from: string, to: string, rates: Record<string, number>): number | null {
  if (from === to) return amount;
  const f = rates[from], t = rates[to];
  if (!f || !t || !Number.isFinite(f) || !Number.isFinite(t)) return null;
  return Math.round((amount / f) * t * 100) / 100;
}


// ---- WooCommerce stores (RCShop BD) -------------------------------------------------------------------------
const WooProduct = z.object({
  id: z.number(), name: z.string().max(300), permalink: z.string().max(500),
  is_in_stock: z.boolean().optional(),
  prices: z.object({ price: z.string().max(20), currency_code: z.string().max(5), currency_minor_unit: z.number().int().min(0).max(4) }),
}).passthrough();

/** Searches to run on a store whose search needs every word to match: the whole query, then each short spec token alone, then the category words. */
export function wooTerms(query: string): string[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const specs = words.filter((w) => /\d/.test(w) && w.length >= 3);
  const cats = words.filter((w) => !/\d/.test(w) && !["inch", "in"].includes(w));
  return [...new Set([query.toLowerCase(), ...specs.slice(0, 2), ...cats.slice(-2)])].slice(0, 4);
}

export function parseWoo(shop: Shop, query: string, products: unknown[], rules?: Rules | null): Candidate[] {
  const out: Candidate[] = [];
  const host = new URL(shop.base).host;
  const seen = new Set<number>();
  for (const raw of products.slice(0, 200)) {
    const p = WooProduct.safeParse(raw);
    if (!p.success || seen.has(p.data.id)) continue;
    seen.add(p.data.id);
    let u: URL;
    try { u = new URL(p.data.permalink); } catch { continue; }
    if (u.protocol !== "https:" || u.host.replace(/^www\./, "") !== host.replace(/^www\./, "")) continue;   // product pages on the shop's own domain only
    const price = Number(p.data.prices.price) / 10 ** p.data.prices.currency_minor_unit;
    if (!Number.isFinite(price) || price <= 0 || price > 1e7) continue;
    const title = decodeEntities(p.data.name);
    if (rules && (!rules.need.test(title) || rules.avoid.test(title))) continue;
    const sc = rules?.score ? rules.score(title) : score(query, title);
    if (sc < 0.5) continue;
    out.push({ shop: shop.name, country: shop.country, title, url: p.data.permalink.split("?")[0], price, currency: p.data.prices.currency_code || shop.currency,
      available: p.data.is_in_stock !== false, score: sc, match: sc >= 0.75 ? "good" : "loose", pack: packSize(title) });
  }
  return out;
}

// ---- convert first, then rank --------------------------------------------------------------------------------
export interface Priced extends Candidate { priceTo: number | null }
/**
 * Convert every candidate to the target currency and rank by the price of ONE piece in that currency
 * (ranking raw prices would put 3,500 BDT ahead of 26 USD). Good matches first, then in stock, then
 * shops in `prefer` (your country), then cheapest. Candidates that cannot be converted go last.
 */
export function finish(c: Candidate[], to: string, rates: Record<string, number> | null, prefer?: "BD" | "US"): Priced[] {
  const priced: Priced[] = c.map((x) => ({ ...x, priceTo: rates ? convert(x.price, x.currency, to, rates) : x.currency === to ? x.price : null }));
  const unit = (x: Priced) => (x.priceTo == null ? Infinity : x.priceTo / x.pack);
  return priced.sort((a, b) => (Number(b.match === "good") - Number(a.match === "good")) || (Number(b.available) - Number(a.available))
    || (prefer ? Number(b.country === prefer) - Number(a.country === prefer) : 0) || Math.round((b.score - a.score) * 100) - 0 || unit(a) - unit(b));
}


/** A search page on the shop, for when no product matched and you want to look yourself. */
export function searchUrl(shop: Shop, query: string): string {
  const q = encodeURIComponent(query.replace(/\b(\d+)(kv|mah|uf|awg)\b/gi, "$1 $2"));
  return shop.kind === "woo" ? `${shop.base}/?s=${q}&post_type=product` : `${shop.base}/search?q=${q}`;
}
