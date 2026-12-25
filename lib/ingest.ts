// Reads a shop's public product list (Shopify /products.json) and turns it into catalog rows.
// Shared by the local script (npm run catalog:ingest) and the scheduled job (app/api/cron/catalog).
// Only shops whose robots.txt does not disallow /products.json are listed. Polite pace, honest user-agent, no bot-block bypass.
// No imports on purpose: Node runs this file directly for the script.
export interface IngestShop { id: string; name: string; base: string }
export const INGEST_SHOPS: IngestShop[] = [
  { id: "rcdrone", name: "RCDrone", base: "https://rcdrone.top" },
  { id: "unmanned", name: "Unmanned Tech", base: "https://unmannedtechshop.co.uk" },
  { id: "hobbywing", name: "Hobbywing Direct", base: "https://www.hobbywingdirect.com" },
  { id: "rdq", name: "RaceDayQuads", base: "https://www.racedayquads.com" },
  { id: "rr", name: "Rotor Riot", base: "https://rotorriot.com" },
  { id: "irlock", name: "IR-LOCK (T-Motor reseller)", base: "https://irlock.com" },
];

export interface Row {
  k: string; n: string; s: string; u: string; p: number | null; c: string; usd: number | null; a: boolean;
  sp: { kv?: number; cells?: number | number[]; mah?: number; amps?: number; stator?: string; inch?: number; g?: number };
}

const UA = "drone-builder-catalog (personal project; polite, about 1 request per second)";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function get(url: string): Promise<any> {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
export async function getFx(): Promise<Record<string, number>> { return (await get("https://open.er-api.com/v6/latest/USD")).rates; }

const BAD = /combo|defective|spares or repair|\bfault|\bfaulty|gift card|\bservo\b|stepper|gear ?motor|brushed|robot|\brc car\b|crawler|1\/10|1\/8|boat|\bfan\b|sensor|lidar|encoder|vibration|\bpumps?\b/i;
// things that name an ESC but are not one: noise capacitors, cables, covers, wire wraps, mounting plates
const ESC_ACCESSORY = /capacitor|\bcables?\b|\besc cover\b|wire wrap|braided|mounting plate|power filter|noise|harness|heat ?shrink|heat ?sinks?|programmer|flasher|adapter|\bpdb\b/i;
// a complete drone is never an ESC, whatever rating its title lists
const COMPLETE_DRONE = /\bwheelbase\b|\bframe\b/i;
// an accessory the ESC ships with ("ESC 55A (with Cable)", "heatsink included") does not make the listing an accessory
const ESC_SHIPS_WITH = /(?:\b(?:alum\w*|cnc|alloy|metal)\s+heat ?sinks?)|(?:\bwith\b|\bw\/|\+|&|\bincl\w*)\s*(?:\w+\s+){0,2}(?:capacitors?|caps?|cables?|noise|heat ?sinks?|harness|adapter|filter)|(?:capacitors?|cables?|noise filter|heat ?sinks?|harness|filter)\s+(?:is |are )?incl\w*/gi;
// a 4-in-1 or 20x20 stack with a loom or filter is still the ESC
const STACK = /4.?in.?1|\b\d{2}x\d{2}\b/i;
const isAccessoryTitle = (t: string) => {
  let s = t.replace(ESC_SHIPS_WITH, " ");
  if (STACK.test(t)) s = s.replace(/harness|noise/gi, " ");
  return ESC_ACCESSORY.test(s);
};
/** Category from a product title and type, or null when it is not a drone part we list. Most specific first. */
export function classify(title: string, type = ""): string | null {
  const t = `${title} | ${type}`;
  if (BAD.test(t)) return null;
  if (/flight ?controller|\bfc\b|\baio\b|\bstack\b/i.test(t)) return "fc";
  const escWords = /\besc\b|speed controller|4.?in.?1/i.test(t) && /\d+ ?a\b|\besc\b/i.test(t);
  // a motor sold with an ESC (kit, power system, propulsion set) is not an ESC and not a single motor either
  if (escWords && /\b\d{2,5} ?kv\b|\bkv ?\d{2,5}\b|propulsion|power system/i.test(t)) return null;
  if (escWords && !COMPLETE_DRONE.test(t) && !isAccessoryTitle(t)) return "esc";
  if (/propeller|\bprops?\b/i.test(t)) return "prop";
  if (/lipo|li-?ion|li-?po|battery/i.test(t) && /\b\d{1,2}s\b/i.test(t) && /\d+ ?mah|\d+(\.\d+)? ?ah\b/i.test(t)) return "battery";
  if (/\bmotors?\b/i.test(t) && /\b\d{2,5} ?kv\b|\bkv ?\d{2,5}\b/i.test(t)) return "motor";
  if (/power distribution|\bpdb\b/i.test(t)) return "pdb";
  if (/\bframe\b|frame kit|\bchassis\b/i.test(t) && !/protector|screw|arm only|spare/i.test(t)) return "frame";
  if (/capacitor/i.test(t)) return "cap";
  if (/\bxt ?30|\bxt ?60|\bxt ?90|\bxt ?150|\bec[35]\b|\bamass|\bqs ?8|connector|\bbullet/i.test(t) && !/battery/i.test(t)) return "connector";
  if (/silicone wire|\bawg\b|power cable|wire\b/i.test(t) && /\bawg\b|\bmm2?\b|silicone/i.test(t)) return "wire";
  return null;
}

// complete drones, accessories and RC-toy parts that the category words can still catch
const NOT_A_PART = /\b(bnf|pnp|rtf|rtr|arf)\b|3d print|\bbundle\b|\bcharger\b|\btester\b|\bgopro\b|\bcoreless\b|\bhelicopter\b|\bdc motors?\b|\bsticker/i;
const NOT_FRAME = /\b(plates?|covers?|tpu|accessor(y|ies)|gps mount|camera mount|antenna|ring|whoop \d+mm)\b/i;
export function isPart(name: string, k: string): boolean { return !NOT_A_PART.test(name) && !(k === "frame" && NOT_FRAME.test(name)); }

/** Numbers a title states (KV, cells, mAh, amps, stator, prop inches, grams). Missing when the title does not say. */
export function specs(title: string, k: string): Row["sp"] {
  const s: Row["sp"] = {}, num = (m: RegExpMatchArray | null) => (m ? Number(m[1]) : undefined);
  const kv = num(title.match(/\b(\d{2,5}) ?kv\b/i)) ?? num(title.match(/\bkv ?(\d{2,5})\b/i)); if (kv) s.kv = kv;
  const cells = title.match(/\b(\d{1,2})s\b(?:\s*[-–~]\s*(\d{1,2})s\b)?/i);
  if (cells && (k === "battery" || k === "esc" || k === "motor" || k === "fc")) s.cells = cells[2] ? [Number(cells[1]), Number(cells[2])] : Number(cells[1]);
  const ah = num(title.match(/\b(\d{1,3}(?:\.\d+)?) ?ah\b/i));
  const mah = num(title.match(/\b(\d{3,6}) ?mah\b/i)) ?? (ah ? Math.round(ah * 1000) : undefined); if (mah) s.mah = mah;
  const amps = num(title.match(/\b(\d{1,3}) ?a\b(?!wg)/i)); if (amps && k === "esc") s.amps = amps;
  const stator = title.match(/(?<![\d.])(\d{4,5})(?![\d.]| ?kv| ?mah)/); if (stator && k === "motor" && /^[1-9]\d{3}$|^\d{5}$/.test(stator[1])) s.stator = stator[1];
  const inch = num(title.match(/\b(\d{1,2}(?:\.\d)?) ?(?:inch|in\b|"|″|”)/i)) ?? num(title.match(/(?<![\d.])(\d{1,2}(?:\.\d)?) ?x ?\d(?:\.\d+)? ?x ?\d\b/i)); if (inch && (k === "prop" || k === "frame")) s.inch = inch;
  const g = num(title.match(/\b(\d{2,4}(?:\.\d)?) ?g\b/i)); if (g && (k === "motor" || k === "battery")) s.g = g;
  return s;
}

/** Fetch one shop. A shop that fails part-way returns what it read and `error`; callers must not treat that as "stopped selling". */
export async function ingestShop(shop: IngestShop, fx: Record<string, number>, opts: { maxPages?: number; delayMs?: number } = {}): Promise<{ rows: Row[]; read: number; error?: string }> {
  const rows: Row[] = [];
  let read = 0, cur = "USD", error: string | undefined;
  try { cur = (await get(`${shop.base}/meta.json`)).currency || "USD"; } catch {}
  if (!fx[cur]) return { rows, read, error: `no FX rate for ${cur}` };
  for (let page = 1; page <= (opts.maxPages ?? 40); page++) {
    let list: any[];
    try { list = (await get(`${shop.base}/products.json?limit=250&page=${page}`)).products; } catch (e: any) { error = `page ${page}: ${e.message}`; break; }
    if (!list?.length) break;
    for (const p of list) {
      read++;
      const vs: any[] = (p.variants ?? []).slice(0, 12), multi = vs.length > 1;
      for (const v of multi ? vs : vs.slice(0, 1)) {
        const name = String(multi && v.title && v.title !== "Default Title" ? `${p.title} – ${v.title}` : p.title).slice(0, 140);
        const k = classify(name, p.product_type || ""), price = Number(v.price), usd = Math.round((price / fx[cur]) * 100) / 100;
        // usd must stay above zero after rounding: the database rejects the whole batch for one 0.00 row
        if (!k || !isPart(name, k) || !Number.isFinite(price) || price <= 0 || !(usd > 0)) continue;
        rows.push({ k, n: name, s: shop.id, u: `${shop.base}/products/${p.handle}`, p: price, c: cur, usd, a: v.available !== false, sp: specs(name, k) });
      }
    }
    await sleep(opts.delayMs ?? 1100);
  }
  return { rows, read, error };
}
