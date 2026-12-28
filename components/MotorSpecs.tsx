import specs from "@/data/motor-specs.json";
import { filterSpecs, type SpecRow } from "@/lib/motorSpecs";
import FilterForm from "./FilterForm";
import { first } from "@/lib/webParams";

const data = specs as unknown as { generatedAt: string; source: string; items: SpecRow[] };
const CAP = 100;
export type SpecParams = { sq?: string | string[]; sst?: string | string[]; smfr?: string | string[] };

const mfrs = [...new Set(data.items.map((r) => r.m))].sort((a, b) => a.localeCompare(b));
const statorCount = data.items.reduce<Record<string, number>>((m, r) => (r.st ? ((m[r.st] = (m[r.st] ?? 0) + 1), m) : m), {});
const statorOpts = Object.keys(statorCount).filter((s) => statorCount[s] >= 10).sort((a, b) => Number(a) - Number(b));
const dash = (v: number | string | null, unit = "") => (v == null ? "n/a" : `${v}${unit}`);

/** Maker-published motor specs (not measured). Filtered on the server from the URL, so it works without JavaScript. */
export default function MotorSpecs({ sp }: { sp: SpecParams }) {
  const sst = first(sp.sst) ?? "", smfr = first(sp.smfr) ?? "";
  const q = (first(sp.sq) ?? "").slice(0, 60), st = statorOpts.includes(sst) ? sst : "", mfr = mfrs.includes(smfr) ? smfr : "";
  const rows = filterSpecs(data.items, { q: q.toLowerCase().trim(), st, mfr });
  return (
    <section id="specs" aria-labelledby="specs-h">
      <h2 id="specs-h" style={{ marginTop: 32 }}>Published specifications</h2>
      <p className="lead">{data.items.length.toLocaleString("en-US")} FPV and multirotor motors with the numbers each maker publishes: KV, weight, resistance, peak current, mounting pattern. These are datasheet values, <b>not measured</b>, and are kept apart from the thrust tests above. n/a means the maker did not publish it.</p>
      <FilterForm action="/motors" className="controls">
        <div><label htmlFor="sq">Search</label><input id="sq" name="sq" type="search" defaultValue={q} placeholder="e.g. xing 2207, kv 1750" maxLength={60} style={{ width: 240 }} /></div>
        <div><label htmlFor="sst">Stator</label><select id="sst" name="sst" defaultValue={st}><option value="">Any</option>{statorOpts.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
        <div><label htmlFor="smfr">Maker</label><select id="smfr" name="smfr" defaultValue={mfr}><option value="">All makers</option>{mfrs.map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
        <button type="submit" className="primary">Apply</button>
        {(q || st || mfr) && <a href="/motors#specs">Clear filters</a>}
      </FilterForm>
      <p className="hint" role="status">{rows.length.toLocaleString("en-US")} of {data.items.length.toLocaleString("en-US")} motors match{rows.length > CAP ? `, showing the first ${CAP}` : ""}.</p>
      {rows.length === 0 ? <p className="cat-empty">Nothing matches. Try fewer words or clear the filters.</p> : (
        <div className="tablewrap">
          <table className="lib">
            <thead><tr><th>Motor</th><th>KV</th><th>Stator</th><th>Cells</th><th>Weight</th><th>Resistance</th><th>Peak current</th><th>Mount</th><th>Price</th><th></th></tr></thead>
            <tbody>
              {rows.slice(0, CAP).map((r, i) => (
                <tr key={i}>
                  <td>{r.n}<small>{r.m}</small></td>
                  <td>{dash(r.kv)}</td><td>{dash(r.st)}</td><td>{r.s ? (r.s[0] === r.s[1] ? `${r.s[0]}S` : `${r.s[0]}-${r.s[1]}S`) : "n/a"}</td>
                  <td>{dash(r.g, " g")}</td><td>{dash(r.ir, " mΩ")}</td><td>{dash(r.ip, " A")}</td><td>{dash(r.mt, " mm")}</td><td>{r.usd != null ? `$${r.usd}` : "n/a"}</td>
                  <td>{r.u ? <a href={r.u} target="_blank" rel="noopener noreferrer">source</a> : null}{r.kv ? <small><a href={`/?mode=kv&val=${r.kv}${r.g != null ? `&mg=${r.g}` : ""}${r.ir != null ? `&ir=${r.ir}` : ""}`}>Use in builder</a></small> : null}</td>
                </tr>))}
            </tbody>
          </table>
        </div>
      )}
      <p className="note">Data: <a href="https://github.com/marc-frank/motor-database" target="_blank" rel="noopener noreferrer">marc-frank/motor-database</a> (MIT licence, copyright 2024 Marc Frank), filtered to FPV and multirotor motors, copied {data.generatedAt.slice(0, 10)}.</p>
    </section>
  );
}
