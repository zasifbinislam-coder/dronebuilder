// Catalog in Supabase: read with the public anon key (row-level security allows select), write only through the
// catalog_sync() function with CATALOG_SYNC_SECRET (server side / your terminal only, never a NEXT_PUBLIC_ variable).
// Plain fetch to PostgREST, no imports, so the sync script can run this file directly.
import type { Row } from "./ingest.ts";

const SB = () => process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, ""), KEY = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const headers = () => ({ apikey: KEY()!, authorization: `Bearer ${KEY()}`, "content-type": "application/json" });

// Postgres text can't hold \u0000 (some shops send it in place of "°"); drop it, or the whole batch is rejected.
const clean = (s: string) => s.replace(/\u0000/g, "");
export const toDb = (r: Row) => ({ k: r.k, name: clean(r.n), url: clean(r.u), price: r.p, currency: r.c, usd: r.usd, in_stock: r.a, specs: r.sp });
export const fromDb = (d: any, s: string): Row => ({ k: d.k, n: d.name, s, u: d.url, p: d.price == null ? null : Number(d.price), c: d.currency, usd: d.usd == null ? null : Number(d.usd), a: d.in_stock, sp: d.specs ?? {} });

async function rpc(secret: string, shop: string, rows: unknown[], started: string | null, finish: boolean): Promise<number> {
  const r = await fetch(`${SB()}/rest/v1/rpc/catalog_sync`, {
    method: "POST", headers: headers(), signal: AbortSignal.timeout(60000),
    body: JSON.stringify({ p_secret: secret, p_shop: shop, p_rows: rows, p_started: started, p_finish: finish }),
  });
  if (!r.ok) throw new Error(`catalog_sync ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return Number(await r.json());
}

/**
 * Save one shop's rows. Rows the shop no longer lists are removed only after every batch went through,
 * and never when the shop returned nothing (a failed fetch must not wipe the catalog).
 */
export async function pushShop(secret: string, shop: string, rows: Row[], opts: { complete: boolean }): Promise<{ saved: number; removedStale: boolean }> {
  if (!SB() || !KEY()) throw new Error("Supabase URL / anon key not set");
  // Margin for clock difference between here and the database. If this machine's clock runs ahead, rows saved a moment ago
  // would look "not seen since started" and be deleted. Runs are hours apart, so a minute of margin costs nothing.
  const started = new Date(Date.now() - 60_000).toISOString();
  let saved = 0;
  for (let i = 0; i < rows.length; i += 500) saved += await rpc(secret, shop, rows.slice(i, i + 500).map(toDb), null, false);
  const finish = opts.complete && rows.length > 0;
  if (finish) await rpc(secret, shop, [], started, true);
  return { saved, removedStale: finish };
}

/** All rows of one category from the database, or null when the table is missing, empty or unreachable. */
export async function loadCategoryDb(k: string): Promise<Row[] | null> {
  if (!SB() || !KEY() || !/^[a-z]{2,12}$/.test(k)) return null;
  const out: Row[] = [];
  try {
    for (let off = 0; off < 60000; off += 1000) {
      const r = await fetch(`${SB()}/rest/v1/catalog_items?select=shop,k,name,url,price,currency,usd,in_stock,specs&k=eq.${k}&order=uid&limit=1000&offset=${off}`, { headers: headers(), signal: AbortSignal.timeout(15000) });
      if (!r.ok) return null;
      const page: any[] = await r.json();
      for (const d of page) out.push(fromDb(d, d.shop));
      if (page.length < 1000) break;
    }
  } catch { return null; }
  return out.length ? out : null;
}
