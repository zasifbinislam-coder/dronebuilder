import Link from "next/link";
import PageHead from "@/components/PageHead";
import BuildSummary from "@/components/BuildSummary";
import FilterForm from "@/components/FilterForm";
import { parseCatalogQuery, filterCatalog } from "@/lib/catalogFilter";
import { usdToBdt } from "@/lib/fx";
import specsFile from "@/data/motor-specs.json";
import { buildSpecIndex, matchSpec, specLine } from "@/lib/motorJoin";
import type { SpecRow } from "@/lib/motorSpecs";
import { parseLanded, landedParams, landedBdt, DEFAULT_LANDED } from "@/lib/landed";
import { getCategory, bundledStats, SHOP_NAMES } from "@/lib/catalogLoad";
import { first, httpUrl } from "@/lib/webParams";

export const metadata = { title: "Parts catalog: prices in USD and BDT" };
export const revalidate = 43200;

const CATS: [string, string][] = [["motor", "Motors"], ["esc", "ESC"], ["battery", "Batteries"], ["prop", "Propellers"], ["fc", "Flight controllers"], ["frame", "Frames"], ["connector", "Connectors"], ["wire", "Wire"], ["cap", "Capacitors"], ["pdb", "PDB"]];
const money = (n: number, c: string) => `${c === "BDT" ? "৳" : "$"}${Math.round(n).toLocaleString("en-US")}`;

const SPEC_INDEX = buildSpecIndex((specsFile as unknown as { items: SpecRow[] }).items);

type SP = Record<string, string | string[] | undefined>;

export default async function CatalogPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const kRaw = first(sp.k);
  const k = CATS.some(([id]) => id === kRaw) ? kRaw! : "motor";
  const rate = await usdToBdt();
  const { rows: all, source } = await getCategory(k);
  const shopsHere = [...new Set(all.map((i) => i.s))].sort((a, b) => (SHOP_NAMES[a] ?? a).localeCompare(SHOP_NAMES[b] ?? b));
  const query = parseCatalogQuery(sp, shopsHere);
  const landed = parseLanded(sp), lp = landedParams(landed);
  const rows = filterCatalog(all, query);
  const total = all.length, stats = bundledStats();
  const filtered = !!(query.q || query.shop || query.stock || query.max != null || query.sort !== "price");
  const catName = CATS.find(([id]) => id === k)![1].toLowerCase();
  const inStock = rows.filter((i) => i.a), prices = inStock.flatMap((i) => (i.usd != null ? [i.usd] : [])).sort((a, b) => a - b);
  const shopPrice = (usd?: number) => (usd == null ? "none" : rate ? money(usd * rate, "BDT") : money(usd, "USD"));
  return (
    <main id="main" className="page">
      <PageHead title="Parts catalog" lead={<>Real parts from {Object.keys(SHOP_NAMES).length - 1} shops with today&apos;s prices in taka. Choose a part type, then type what you need.</>}>
      <nav className="cat-tabs" aria-label="Part type">
        {CATS.map(([id, n]) => <Link key={id} href={`/catalog?k=${id}${lp}`} aria-current={id === k ? "page" : undefined}>{n}</Link>)}
      </nav>
      <FilterForm key={k} action="/catalog" className="cat-form">
        <input type="hidden" name="k" value={k} />
        <label>Search <input name="q" defaultValue={query.q} placeholder="e.g. u13 kv130, 2207, 6s 1300" maxLength={60} /></label>
        <label>Shop <select name="shop" defaultValue={query.shop}><option value="">All shops</option>{shopsHere.map((s) => <option key={s} value={s}>{SHOP_NAMES[s] ?? s}</option>)}</select></label>
        <label>Max price (USD) <input name="max" type="number" min="1" step="1" inputMode="numeric" defaultValue={query.max ?? ""} /></label>
        <label>Sort <select name="sort" defaultValue={query.sort}><option value="price">Price, low to high</option><option value="price-desc">Price, high to low</option><option value="name">Name</option></select></label>
        <label className="check"><input type="checkbox" name="stock" value="1" defaultChecked={query.stock} /> In stock only</label>
        <details className="cat-landed" open={landed.duty !== DEFAULT_LANDED.duty || landed.vat !== DEFAULT_LANDED.vat || landed.ship !== DEFAULT_LANDED.ship}>
          <summary>Landed cost to Bangladesh (estimate)</summary>
          <p className="hint">Landed = (price + shipping) × {rate ? rate.toFixed(2) : "FX rate"} × (1 + duty) × (1 + VAT). The duty is a placeholder (about 14% on average, up to 25%, not checked per part): look up the real rate for your part before you buy.</p>
          <div className="cat-landed-fields">
            <label>Import duty (%) <input name="duty" type="number" min="0" max="100" step="0.5" defaultValue={landed.duty} /></label>
            <label>VAT (%) <input name="vat" type="number" min="0" max="100" step="0.5" defaultValue={landed.vat} /></label>
            <label>Shipping per item (USD) <input name="ship" type="number" min="0" max="1000" step="0.5" defaultValue={landed.ship} /></label>
          </div>
        </details>
        <button type="submit">Apply</button>
        {filtered && <a href={`/catalog?k=${k}${lp}`} className="cat-clear">Clear filters</a>}
      </FilterForm>
      </PageHead>
      <div className="band"><BuildSummary label="Prices for this list" metrics={[
        { label: "Matching", value: rows.length.toLocaleString("en-US"), hint: `of ${total.toLocaleString("en-US")} ${catName}` },
        { label: "In stock", value: inStock.length.toLocaleString("en-US"), hint: "you can order these now" },
        { label: "Cheapest in stock", value: shopPrice(prices[0]), hint: "before shipping and duty" },
        { label: "Typical price", value: shopPrice(prices[Math.floor(prices.length / 2)]), hint: "half cost less, half cost more" },
      ]} /></div>
      <div className="wrap">
      <p className="meta" role="status">{rows.length.toLocaleString("en-US")} of {total.toLocaleString("en-US")} {catName} match{rows.length > 200 ? " (showing the first 200)" : ""}.</p>
      {rows.length === 0 ? (
        <p className="cat-empty">Nothing matches. Try fewer words{filtered ? <>, or <a href={`/catalog?k=${k}${lp}`}>clear the filters</a></> : ""}.</p>
      ) : (
        <div className="cat-tablewrap">
          <table className="cat-table">
            <thead><tr><th>Part</th><th>Shop</th><th>USD</th><th>BDT at shop price</th><th>Landed BDT</th><th>Stock</th></tr></thead>
            <tbody>
              {rows.slice(0, 200).map((i, x) => (
                <tr key={i.u + x} className={i.a ? undefined : "out"}>
                  <td className="nm">{httpUrl(i.u) ? <a href={httpUrl(i.u)!} target="_blank" rel="noopener noreferrer">{i.n}</a> : i.n}{(() => { const sp = k === "motor" ? matchSpec(SPEC_INDEX, i.n, i.sp?.kv) : null; const line = sp ? specLine(sp) : ""; return line ? <small className="spec" title="Published by the maker, not measured">{line} <span className="dim">(maker spec)</span></small> : null; })()}</td>
                  <td data-label="Shop">{SHOP_NAMES[i.s] ?? i.s}</td>
                  <td data-label="USD" className="num">{i.usd == null ? "ask" : money(i.usd, "USD")}</td>
                  <td data-label="BDT" className="num">{i.usd != null && rate ? money(i.usd * rate, "BDT") : "—"}</td>
                  <td data-label="Landed BDT" className="num"><b>{(() => { const v = landedBdt(i.usd, rate, landed); return v == null ? "—" : money(v, "BDT"); })()}</b></td>
                  <td data-label="Stock">{i.a ? "in stock" : "sold out"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="note">Parts copied from {Object.keys(SHOP_NAMES).length - 1} shops that publish their product list ({source === "database" ? "live from the Supabase catalog, refreshed automatically" : `from the copy shipped with the app, ${stats.generatedAt.slice(0, 10)}`}). Prices are stored in USD and shown in BDT at today's rate{rate ? ` (1 USD = ${rate.toFixed(2)} BDT)` : " (rate unavailable right now, so USD only)"}. Prices change: the shop link is the truth.</p>
      </div>
    </main>
  );
}
