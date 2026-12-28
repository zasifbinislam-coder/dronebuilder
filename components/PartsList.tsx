"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildParts, priceLines, toCsv, toText, type AutoPrices, type ExtraLine, type Prices } from "@/lib/parts";
import { queryFor, searchUrl, SHOPS } from "@/lib/prices";
import { download, safeName } from "@/lib/export";
import { buyChecks, checkSummary, type CheckItem } from "@/lib/buyCheck";
import Tick from "./Tick";
import type { BuildResult } from "@/lib/types";

const KEY = "drone.prices";
interface Saved { currency: string; prices: Prices; extras: ExtraLine[]; online: boolean; local: boolean }
const DEFAULT: Saved = { currency: "BDT", prices: {}, extras: [], online: true, local: true };

interface Hit { country: "BD" | "US"; pack: number; shop: string; title: string; url: string; price: number; currency: string; priceTo: number | null; available: boolean; match: "good" | "loose" }
interface Found { query: string; to: string; status: "loading" | "done" | "error" | "limited"; hits: Hit[]; pick: number; chosen?: boolean }

// Lookups are kept in the browser for 6 hours, so editing a part or reloading does not search the shops again.
const CACHE = "drone.price-cache.v1", TTL = 6 * 3600_000;
const readCache = (k: string): Hit[] | null => { try { const c = JSON.parse(localStorage.getItem(CACHE) || "{}")[k]; return c && Date.now() - c.at < TTL ? c.hits : null; } catch { return null; } };
const writeCache = (k: string, hits: Hit[]) => { try { const all = JSON.parse(localStorage.getItem(CACHE) || "{}"); const keep = Object.entries(all).filter(([, v]: any) => Date.now() - v.at < TTL).slice(-200); localStorage.setItem(CACHE, JSON.stringify({ ...Object.fromEntries(keep), [k]: { at: Date.now(), hits } })); } catch {} };

function load(): Saved {
  try {
    const j = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!j || typeof j !== "object") return DEFAULT;
    const prices: Prices = {};
    for (const [k, v] of Object.entries(j.prices ?? {})) if (typeof v === "number" && Number.isFinite(v) && v >= 0) prices[k] = v;
    const extras: ExtraLine[] = Array.isArray(j.extras) ? j.extras.filter((e: any) => e && typeof e.id === "string" && typeof e.name === "string" && Number.isInteger(e.qty) && e.qty > 0).slice(0, 40)
      .map((e: any) => ({ id: e.id.slice(0, 20), name: e.name.slice(0, 60), qty: Math.min(e.qty, 999) })) : [];
    const cur = typeof j.currency === "string" && /^[A-Za-z]{3}$/.test(j.currency) ? j.currency.toUpperCase() : "BDT";
    return { currency: cur, prices, extras, online: j.online !== false, local: j.local !== false };
  } catch { return DEFAULT; }
}
const asHit = (x: any): Hit | null =>
  x && typeof x.shop === "string" && typeof x.title === "string" && typeof x.url === "string" && /^https:\/\//.test(x.url) && Number.isFinite(x.price)
    ? { country: x.country === "BD" ? "BD" : "US", pack: Number.isInteger(x.pack) && x.pack >= 1 && x.pack <= 100 ? x.pack : 1, shop: x.shop, title: x.title, url: x.url, price: x.price, currency: String(x.currency), priceTo: Number.isFinite(x.priceTo) ? x.priceTo : null, available: x.available !== false, match: x.match === "good" ? "good" : "loose" } : null;

export default function PartsList({ R, name }: { R: BuildResult & Record<string, any>; name: string }) {
  const [s, setS] = useState<Saved>(DEFAULT);
  const [ready, setReady] = useState(false);
  const [found, setFound] = useState<Record<string, Found>>({});
  const [tick, setTick] = useState(0);                          // bump to force a refresh
  useEffect(() => { setS(load()); setReady(true); }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }, [s, ready]);

  const parts = useMemo(() => buildParts(R), [R]);
  const queries = useMemo(() => parts.map((p) => [p.id, queryFor(p, R)] as const).filter((x): x is readonly [string, string] => !!x[1]), [parts, R]);
  const qOf: Record<string, string> = Object.fromEntries(queries);
  const qkey = JSON.stringify(queries) + "|" + s.currency;

  // look prices up online whenever the parts (or the currency) change
  const seq = useRef(0);
  useEffect(() => {
    if (!ready || !s.online) return;
    const run = ++seq.current;
    const t = setTimeout(async () => {
      for (const [id, query] of queries) {
        if (run !== seq.current) return;
        setFound((f) => (f[id]?.query === query && f[id]?.to === s.currency && f[id]?.status === "done" && tick === 0 ? f : { ...f, [id]: { query, to: s.currency, status: "loading", hits: [], pick: 0 } }));
        const ck = `${query}|${s.currency}|${id}|${s.local ? "BD" : ""}`;
        const cached = readCache(ck);
        if (cached) { if (run === seq.current) setFound((f) => ({ ...f, [id]: { query, to: s.currency, status: "done", hits: cached, pick: 0 } })); continue; }
        try {
          const r = await fetch(`/api/prices?q=${encodeURIComponent(query)}&to=${encodeURIComponent(s.currency)}&part=${encodeURIComponent(id)}${s.local ? "&prefer=BD" : ""}`);
          if (r.status === 429) { if (run === seq.current) setFound((f) => ({ ...f, [id]: { query, to: s.currency, status: "limited", hits: [], pick: 0 } })); continue; }
          if (!r.ok) throw new Error(String(r.status));
          const j = await r.json();
          const hits = (Array.isArray(j.results) ? j.results : []).map(asHit).filter(Boolean) as Hit[];
          if (hits.length) writeCache(ck, hits);                      // an empty answer may be a shop being down: do not remember it
          if (run === seq.current) setFound((f) => ({ ...f, [id]: { query, to: s.currency, status: "done", hits, pick: 0 } }));
        } catch { if (run === seq.current) setFound((f) => ({ ...f, [id]: { query, to: s.currency, status: "error", hits: [], pick: 0 } })); }
        await new Promise((r) => setTimeout(r, 150));
      }
    }, 700);
    return () => clearTimeout(t);
  }, [qkey, ready, s.online, s.local, tick]);                              // eslint-disable-line react-hooks/exhaustive-deps

  const auto: AutoPrices = useMemo(() => {
    const out: AutoPrices = {};
    for (const [id, f] of Object.entries(found)) {
      const h = f.hits[f.pick];
      // only a close match is filled in by itself; a loose one needs you to pick it
      if (s.online && h && h.priceTo != null && (h.match === "good" || f.chosen) && f.query === queries.find((q) => q[0] === id)?.[1])
        out[id] = { price: Math.round((h.priceTo / h.pack) * 100) / 100, note: `${h.shop}: ${h.title}${h.pack > 1 ? ` (pack of ${h.pack})` : ""} ${h.url}` };
    }
    return out;
  }, [found, queries, s.online]);

  const { lines, total, unpriced } = useMemo(() => priceLines(parts, s.extras, s.prices, auto), [parts, s.extras, s.prices, auto]);
  const setPrice = (id: string, v: string) => setS((p) => {
    const prices = { ...p.prices }; const n = parseFloat(v);
    if (v.trim() === "" || !Number.isFinite(n) || n < 0) delete prices[id]; else prices[id] = n;
    return { ...p, prices };
  });
  const money = (n: number | null) => n == null ? "" : n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const addExtra = () => setS((p) => ({ ...p, extras: [...p.extras, { id: `x${Date.now().toString(36)}`, name: "", qty: 1 }].slice(0, 40) }));
  const editExtra = (id: string, patch: Partial<ExtraLine>) => setS((p) => ({ ...p, extras: p.extras.map((e) => e.id === id ? { ...e, ...patch } : e) }));
  const delExtra = (id: string) => setS((p) => { const prices = { ...p.prices }; delete prices[id]; return { ...p, extras: p.extras.filter((e) => e.id !== id), prices }; });
  const isExtra = (id: string) => s.extras.some((e) => e.id === id);
  const shown = lines.map((l) => (isExtra(l.id) ? { ...l, name: s.extras.find((e) => e.id === l.id)!.name } : l));
  const withNames = lines.map((l, i) => ({ ...l, name: shown[i].name }));
  // what to look at again before buying: loose matches, sold out products, parts with no price
  const checks = useMemo(() => buyChecks(shown.map((l): CheckItem => {
    const f = found[l.id], h = f?.status === "done" ? f.hits[f.pick] : undefined;
    return { name: l.name, match: h ? h.match : null, available: h ? h.available : true, priced: l.unit != null, included: l.source === "included" };
  })), [shown, found]);
  const flagged = (name: string) => checks.loose.includes(name) || checks.soldOut.includes(name);
  const checkText = checkSummary(checks);
  const nothingPriced = lines.every((l) => l.unit == null || l.source === "included");
  const file = safeName(name);
  const looking = Object.values(found).some((f) => f.status === "loading");

  // closed on screen until you ask for it, but a printed page always carries the list
  const fold = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    let was = false;
    const before = () => { if (fold.current) { was = fold.current.open; fold.current.open = true; } };
    const after = () => { if (fold.current) fold.current.open = was; };
    window.addEventListener("beforeprint", before); window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, []);

  return (
    <section id="list" className="panel" aria-label="Parts list and cost">
      <p className="sr-only" role="status">{looking ? "" : `Total ${nothingPriced ? "not known yet" : `${money(total)} ${s.currency}`}. ${checkText ? `Check before you buy: ${checkText}.` : "Nothing to check."}`}</p>
      <details className="fold" ref={fold}>
      <summary>
        <h2>Parts list and cost</h2>
        <span className="cost"><b><Tick value={nothingPriced ? "no prices yet" : `${money(total)} ${s.currency}`} /></b>{checkText && <em>Check before you buy: {checkText}</em>}</span>
      </summary>
      <p className="note" style={{ marginTop: 0 }}>
        {s.online ? "Prices are looked up online as your parts change, from RCShop BD (Dhaka) and two US shops, RaceDayQuads and Rotor Riot. US prices are converted and do not include shipping or import duty. " : "Online lookup is off. "}
        Matches come from the shops&apos; search results, so check each title is the part you want. A price you type always replaces the found one.
      </p>
      <div className="controls">
        <div><label htmlFor="cur">Currency (3 letters)</label><input id="cur" type="text" maxLength={3} value={s.currency} style={{ width: 90 }}
          onChange={(e) => setS((p) => ({ ...p, currency: e.target.value.toUpperCase().replace(/[^A-Z]/g, "") }))} /></div>
        <label className="check"><input type="checkbox" checked={s.online} onChange={(e) => setS((p) => ({ ...p, online: e.target.checked }))} /> Look up prices online</label>
        <label className="check"><input type="checkbox" checked={s.local} disabled={!s.online} onChange={(e) => { setFound({}); setS((p) => ({ ...p, local: e.target.checked })); }} /> Bangladesh shops first</label>
        <button type="button" onClick={() => { setFound({}); setTick((t) => t + 1); }} disabled={!s.online || looking}>{looking ? "Looking up…" : "Refresh prices"}</button>
      </div>
      <div className="tablewrap">
        <table className="lib pl">
          <caption className="sr-only">Parts list: what to buy, how many, unit price and total</caption>
          <thead><tr><th scope="col">Part</th><th scope="col">Qty</th><th scope="col">Unit price</th><th scope="col">Total</th><th scope="col"><span className="sr-only">Remove</span></th></tr></thead>
          <tbody>
            {shown.map((l) => {
              const ex = isExtra(l.id), f = found[l.id], h = f?.hits[f.pick];
              const mine = s.prices[l.id] != null;
              return (
                <tr key={l.id} className={!ex && flagged(l.name) ? "warn" : undefined}>
                  <td>
                    {ex ? <input aria-label="Part name" type="text" maxLength={60} value={l.name} placeholder="e.g. Camera, VTX, receiver" onChange={(e) => editExtra(l.id, { name: e.target.value })} /> : <><b>{l.name}</b><small className="spec">{l.spec}</small></>}
                    {!ex && s.online && f?.status === "loading" && <small className="spec">looking up a price…</small>}
                    {!ex && s.online && f?.status === "error" && <small className="spec">price lookup failed, type one or press Refresh</small>}
                    {!ex && s.online && f?.status === "limited" && <small className="spec">too many lookups just now: wait a few minutes and press Refresh, or type a price</small>}
                    {!ex && s.online && f?.status === "done" && f.hits.length === 0 && <small className="spec">no matching product found</small>}
                    {!ex && l.source === "included" && <small className="spec">included: {l.note}. Nothing to buy.</small>}
                    {!ex && l.source == null && f?.status !== "loading" && qOf[l.id] && (
                      <small className="spec">Search yourself: {SHOPS.map((sh, i) => <span key={sh.id}>{i > 0 && " · "}<a href={searchUrl(sh, qOf[l.id])} target="_blank" rel="noopener noreferrer">{sh.name}</a></span>)}</small>)}
                    {!ex && l.source == null && !qOf[l.id] && <small className="spec">not searched for this part: type a price</small>}
                    {!ex && s.online && f?.status === "done" && h && (
                      <small className="found">
                        <a href={h.url} target="_blank" rel="noopener noreferrer">{h.shop}: {h.title}</a>
                        {" "}<span className={h.match === "good" ? "tag good" : "tag"}>{h.match === "good" ? "close match" : "loose match"}</span>{h.country === "BD" && <span className="tag bd">Bangladesh</span>}{l.id === "fc" && /\b(esc|stack|4in1|4-in-1)\b/i.test(h.title) && <span className="tag">includes ESC: skip the ESC line</span>}
                        {h.pack > 1 && <span className="tag">pack of {h.pack}</span>}
                        {!h.available && <span className="tag">sold out</span>}
                        {h.priceTo == null && <span className="tag">no exchange rate</span>}
                        {h.match === "loose" && !f.chosen && (<>{" "}<button type="button" className="x" onClick={() => setFound((x) => ({ ...x, [l.id]: { ...f, chosen: true } }))}>Use this price: {money(Math.round(((h.priceTo ?? h.price) / h.pack) * 100) / 100)} {h.priceTo != null ? s.currency : h.currency} each</button></>)}
                        {f.hits.length > 1 && (
                          <select aria-label={`Other matches for ${l.name}`} value={f.pick} onChange={(e) => setFound((x) => ({ ...x, [l.id]: { ...f, pick: +e.target.value, chosen: true } }))}>
                            {f.hits.map((x, i) => <option key={i} value={i}>{x.country === "BD" ? "BD " : ""}{x.shop} · {x.title.slice(0, 50)} · {x.priceTo ?? x.price} {x.priceTo != null ? s.currency : x.currency}</option>)}
                          </select>)}
                      </small>)}
                    {!ex && s.online && f?.status === "done" && h && (h.match === "loose" || !h.available) && (
                      <small className="why">{[h.match === "loose" && "Closest match, not the exact part. Check the title and specs.", !h.available && "Sold out at this shop."].filter(Boolean).join(" ")}</small>)}
                  </td>
                  <td>{ex ? <input aria-label="Quantity" type="number" min={1} max={999} value={l.qty} style={{ width: 70 }} onChange={(e) => editExtra(l.id, { qty: Math.max(1, Math.min(999, Math.round(+e.target.value) || 1)) })} /> : l.qty}</td>
                  <td>
                    <input aria-label={`Unit price for ${l.name || "part"}`} type="number" inputMode="decimal" min={0} step="any" value={mine ? s.prices[l.id] : ""}
                      placeholder={l.source === "shop" && l.unit != null ? money(l.unit) : "price"} style={{ width: 100 }} onChange={(e) => setPrice(l.id, e.target.value)} />
                    {l.source === "shop" && <small className="spec">found online</small>}
                    {mine && <small className="spec">you set this</small>}
                  </td>
                  <td className="num">{l.source === "included" ? <span className="dim">included</span> : l.total == null ? <span className="dim">no price</span> : `${money(l.total)} ${s.currency}`}</td>
                  <td>{ex && <button type="button" className="x" onClick={() => delExtra(l.id)} aria-label={`Remove ${l.name || "line"}`}>remove</button>}</td>
                </tr>);
            })}
          </tbody>
          <tfoot><tr><td colSpan={3}><b>Total</b>{unpriced > 0 && <small> ({unpriced} without a price)</small>}</td><td className="num"><b>{money(total)} {s.currency}</b></td><td /></tr></tfoot>
        </table>
      </div>
      <div className="actions" style={{ marginTop: 12 }}>
        <button type="button" onClick={addExtra}>Add a part</button>
        <button type="button" onClick={() => download(`${file}-parts.csv`, toCsv(name, withNames, total, s.currency), "text/csv")}>Download CSV</button>
        <button type="button" onClick={() => download(`${file}-parts.txt`, toText(name, withNames, total, s.currency, unpriced))}>Download text</button>
        <button type="button" onClick={() => navigator.clipboard?.writeText(toText(name, withNames, total, s.currency, unpriced))}>Copy</button>
        <button type="button" onClick={() => window.print()}>Print</button>
      </div>
      </details>
    </section>
  );
}
