"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import type { MotorTest } from "@/lib/motors";
import { useMotors } from "./useMotors";
import MotorChart from "./MotorChart";
import PageHead from "./PageHead";

/** Thrust at 0 / 50 / 100 % throttle from the published test rows. Missing points are left out. */
function Curve({ r }: { r: MotorTest }) {
  const max = r.max[0], p50 = r.p50?.[0] ?? null;
  const top = (max ?? (p50 ? p50 * 2 : 1)) * 1.08;
  const X = (t: number) => 6 + t * 88, Y = (g: number) => 54 - (g / top) * 48;
  const pts: [number, number][] = [[0, 0]];
  if (p50 != null) pts.push([0.5, p50]);
  if (max != null) pts.push([1, max]);
  return (
    <svg viewBox="0 0 100 60" className="curve" role="img" aria-label={`Thrust ${p50 != null ? `${p50} g at 50% and ` : ""}${max != null ? `${max} g at full throttle` : ""}`}>
      <line x1="6" y1="54" x2="94" y2="54" stroke="currentColor" strokeWidth="0.8" />
      {pts.length > 2 && <polyline points={pts.map(([t, g]) => `${X(t)},${Y(g)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="1.6" />}
      {pts.slice(1).map(([t, g]) => <circle key={t} cx={X(t)} cy={Y(g)} r="2.4" fill="currentColor" />)}
    </svg>
  );
}

const kvOf = (name: string) => { const m = name.match(/(\d{2,5})\s*KV/i); return m ? +m[1] : null; };
const keyOf = (r: MotorTest) => [r.m, r.prop, r.d, r.S].join("|");
const hrefFor = (r: MotorTest) => {
  const kv = kvOf(r.m);
  return kv ? `/?mode=kv&val=${kv}&S=${r.S}` : `/?mode=prop&val=${r.d}`;
};

export default function MotorLibrary() {
  const { motors: MDB, source, updatedAt } = useMotors();
  const [q, setQ] = useState("");
  const [cells, setCells] = useState(0);
  // kept by name, not by object: a live refresh replaces every row
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const active = MDB.find((r) => keyOf(r) === activeKey) ?? null;
  const setActive = (r: MotorTest | null) => setActiveKey(r && keyOf(r));
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return MDB.filter((r) => (!t || `${r.m} ${r.prop}`.toLowerCase().includes(t)) && (!cells || r.S === cells))
      .sort((a, b) => a.d - b.d || a.m.localeCompare(b.m));
  }, [q, cells, MDB]);
  const shown = useMemo(() => new Set(rows), [rows]);
  const cellOpts = useMemo(() => Array.from(new Set(MDB.map((r) => r.S))).sort((a, b) => a - b), [MDB]);
  return (
    <>
      <PageHead title="Motor library" lead="How hard real motors push, from the makers' own bench tests. Bigger props lift more, so start with your prop size.">
      <div className="controls">
        <div><label htmlFor="mq">Search</label><input id="mq" type="search" value={q} placeholder="motor or prop" onChange={(e) => setQ(e.target.value)} style={{ width: 240 }} /></div>
        <div><label htmlFor="mc">Cells</label>
          <select id="mc" value={cells} onChange={(e) => setCells(+e.target.value)}>
            <option value={0}>Any</option>{cellOpts.map((n) => <option key={n} value={n}>{n}S</option>)}
          </select></div>
        <div className="hint">{rows.length} of {MDB.length} rows · {source === "live" ? `live from the database, updated ${updatedAt?.toLocaleTimeString()}` : "bundled copy (not connected)"}</div>
      </div>
      <MotorChart all={MDB} shown={shown} active={active} onActive={setActive} hrefFor={hrefFor} />
      </PageHead>
      <div className="wrap">
      <h2>Every test, with its source</h2>
      <p className="lead">Thrust is for one motor with the prop shown. n/a means the maker did not publish it.</p>
      <div className="tablewrap">
        <table className="lib">
          <thead><tr><th>Motor</th><th>Prop</th><th>Cells</th><th>Thrust 50%</th><th>Thrust max</th><th>Max A</th><th>Curve</th><th></th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={r === active ? "on" : undefined} onMouseEnter={() => setActive(r)} onMouseLeave={() => setActive(null)}>
                <td>{r.m}{r.note ? <small>{r.note}</small> : null}</td>
                <td>{r.prop}<small>{r.d}&quot;</small></td>
                <td>{r.S}S</td>
                <td>{r.p50?.[0] != null ? `${r.p50[0]} g` : "n/a"}</td>
                <td>{r.max[0] != null ? `${r.max[0]} g` : "n/a"}</td>
                <td>{r.max[1] != null ? `${r.max[1]} A` : "n/a"}</td>
                <td>{r.p50?.[0] != null && r.max[0] != null ? <Curve r={r} /> : <span className="dim">n/a</span>}</td>
                <td><Link href={hrefFor(r)}>Use in builder</Link><small><a href={r.src} target="_blank" rel="noopener noreferrer">source</a></small></td>
              </tr>))}
          </tbody>
        </table>
      </div>
      </div>
    </>
  );
}
