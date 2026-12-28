"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { getBuildBySlug, type SavedBuild } from "@/lib/builds";
import { facts } from "@/components/BuildFacts";
import PageHead from "@/components/PageHead";
import { spanMm } from "@/lib/span";
import MiniDrone from "@/components/MiniDrone";

function Compare() {
  const sp = useSearchParams(); const a = sp.get("a") ?? "", b = sp.get("b") ?? "";
  const [rows, setRows] = useState<[SavedBuild | null, SavedBuild | null] | null>(null);
  useEffect(() => {
    const db = getSupabase(); if (!db) { setRows([null, null]); return; }
    Promise.all([getBuildBySlug(db, a), getBuildBySlug(db, b)]).then(setRows);
  }, [a, b]);
  if (!rows) return <p className="lead">Loading…</p>;
  const [A, B] = rows;
  if (!A || !B) return <p className="lead">One of the builds was not found, or it is private to someone else.</p>;
  const fa = facts(A.input).rows, fb = facts(B.input).rows;
  const sa = spanMm(A.input), sb = spanMm(B.input), top = Math.max(sa, sb);
  return (
    <>
      <div className="cmp head">
        <div /><div><div style={{ width: `${(sa / top) * 100}%` }}><MiniDrone input={A.input} label={A.name} /></div><b>{A.name}</b></div><div><div style={{ width: `${(sb / top) * 100}%` }}><MiniDrone input={B.input} label={B.name} /></div><b>{B.name}</b></div>
      </div>
      <div className="cmp">
        {fa.map(([k, v], i) => { const w = fb[i][1], diff = v !== w;
          return (<div key={k} style={{ display: "contents" }}><div className="ck">{k}</div><div className={diff ? "diff" : ""}>{v}</div><div className={diff ? "diff" : ""}>{w}</div></div>); })}
      </div>
    </>
  );
}
export default function ComparePage() {
  return (<main id="main" className="page"><PageHead title="Compare" lead="Two builds at the same scale. What differs is yellow." /><div className="wrap"><Suspense fallback={null}><Compare /></Suspense></div></main>);
}
