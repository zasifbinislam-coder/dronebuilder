"use client";
import { useMemo } from "react";
import { ESCS } from "@/lib/engine";
import { checkBuild } from "@/lib/check";
import { suggest, pinned } from "@/lib/suggest";
import { mref, type MotorTest } from "@/lib/motors";
import type { BuildInput, BuildResult } from "@/lib/types";
import MotorPicker from "./MotorPicker";

type R = BuildResult & Record<string, any>;
const kvOf = (name: string) => { const m = name.match(/(\d{2,5})\s*KV/i); return m ? +m[1] : null; };

function Field({ id, label, unit, value, auto, onChange, list, step = 1, min = 0, max }: {
  id: string; label: string; unit: string; value: number; auto: string | number; onChange: (v: number) => void; list?: string; step?: number; min?: number; max?: number;
}) {
  const set = value > 0;
  return (
    <div className={`field${set ? " set" : ""}`}>
      <label htmlFor={id}>{label}{set && <span className="pin small">you set this</span>}</label>
      <div className="fi">
        <input id={id} type="number" inputMode="decimal" min={min} max={max} step={step} list={list} value={set ? value : ""} placeholder={`auto: ${auto}`}
          onChange={(e) => { const v = parseFloat(e.target.value); onChange(Number.isFinite(v) && v > 0 ? v : 0); }} />
        <span className="unit">{unit}</span>
        {set && <button type="button" className="x" onClick={() => onChange(0)} aria-label={`Back to automatic ${label}`}>auto</button>}
      </div>
    </div>
  );
}

export default function PartsPanel({ input, R, set, motors }: { input: BuildInput; R: R; set: (p: Partial<BuildInput>) => void; motors: MotorTest[] }) {
  const issues = useMemo(() => checkBuild(R), [R]);
  const sg = useMemo(() => suggest(input), [input]);
  const pin = pinned(input);
  const near = useMemo(() => motors.filter((m) => Math.abs(Math.log(m.d / (R.D as number))) <= 0.35).sort((a, b) => (Number(b.S === R.S) - Number(a.S === R.S)) || Math.abs(Math.log(a.d / R.D)) - Math.abs(Math.log(b.d / R.D))), [motors, R.D, R.S]);
  const refs = useMemo(() => mref(R.D as number, R.S as number, motors), [motors, R.D, R.S]);
  // the fields stay folded; the summary line says how many you set
  const changed = [input.kvOv, input.S, input.mahOv, input.escOv, input.mg, input.ir, input.auw, input.ft].filter((v) => v > 0).length;

  return (
    <section id="parts" className="panel" aria-label="Edit parts">
      <details className="fold">
      <summary>
        <div className="step">Your parts</div><h2>Edit any part</h2>
        <p className="hint">{changed > 0 ? <b className="set-count">{changed} value{changed > 1 ? "s" : ""} set by you</b> : "Everything is chosen automatically."} Open to change the motor, battery, ESC or weight.</p>
      </summary>
      <p className="note" style={{ marginTop: 0 }}>Leave a field empty to let the calculator choose it. Anything you type is kept, and the rest adjusts around it.</p>

      <div className="grid2">
        <MotorPicker currentS={R.S as number} set={set} />
        <div className="field wide">
          <label htmlFor="pick">Pick a real motor <span className="hint">({near.length} with published tests near {R.D}&quot;)</span></label>
          <select id="pick" value="" onChange={(e) => { const m = near[+e.target.value]; if (!m) return; const kv = kvOf(m.m); set({ ...(kv ? { kvOv: kv } : {}), S: m.S }); }}>
            <option value="">Choose a motor to set its KV and cell count…</option>
            {near.map((m, i) => <option key={i} value={i}>{m.m} · {m.S}S · {m.prop}</option>)}
          </select>
        </div>
        <Field id="kvOv" label="Motor KV" unit="KV" value={input.kvOv} auto={R.kvs[R.kvi]} list="kvs" onChange={(v) => set({ kvOv: v })} />
        <Field id="cells2" label="Battery cells" unit="S" value={input.S} auto={`${R.S}S`} step={1} max={24} onChange={(v) => set({ S: Math.round(v) })} />
        <Field id="mah" label="Battery capacity" unit="mAh" value={input.mahOv} auto={Math.round(R.ah * 1000)} step={50} onChange={(v) => set({ mahOv: v })} />
        <div className="field">
          <label htmlFor="chem">Battery chemistry</label>
          <select id="chem" value={input.chem} onChange={(e) => set({ chem: e.target.value as BuildInput["chem"] })}>
            <option value="lipo">LiPo (4.2 V full)</option><option value="hv">LiHV (4.35 V full)</option><option value="li">Li-ion (4.2 V full)</option>
          </select>
        </div>
        <Field id="escOv" label="ESC" unit="A" value={input.escOv} auto={R.escAuto} list="escs" onChange={(v) => set({ escOv: v })} />
        <Field id="mg" label="Motor weight (each)" unit="g" value={input.mg} auto={R.mgTypical != null ? R.mgTypical : "n/a"} step={0.5} onChange={(v) => set({ mg: v })} />
        <Field id="ir" label="Motor resistance (each)" unit="mΩ" value={input.ir} auto={R.irTypical != null ? R.irTypical : "n/a"} step={0.5} onChange={(v) => set({ ir: v })} />
        <Field id="auw" label="Total weight" unit="g" value={input.auw} auto={Math.round(R.auwAuto)} step={5} onChange={(v) => set({ auw: v })} />
        <Field id="ft" label="Flight time target" unit="min" value={input.ft} auto={20} onChange={(v) => set({ ft: v })} />
      </div>
      <datalist id="kvs">{(R.kvs as number[]).map((k) => <option key={k} value={k} />)}</datalist>
      <datalist id="escs">{ESCS.map((e: number) => <option key={e} value={e} />)}</datalist>
      </details>

      <h3 className="sub">Do these parts work together?</h3>
      {issues.length === 0 ? <p className="okline">Yes. No problems found between the motor, ESC, battery and frame.</p> : (
        <ul className="issues">{issues.map((x, i) => <li key={i} className={x.level}><b>{x.level === "error" ? "Problem" : x.level === "warn" ? "Check" : "Note"}</b> {x.text}</li>)}</ul>)}

      <h3 className="sub">Better combinations</h3>
      {sg.list.length === 0 ? <p className="okline">Nothing better found for the parts you fixed.</p> : (
        <>
          <p className="note" style={{ marginTop: 0 }}>
            Same prop and frame, other cell counts and KV options with no problems and a safe tip speed, ranked by hover time.
            {pin.cells && " Cell count is fixed by you."}{pin.kv && " KV is fixed by you."}
          </p>
          <div className="tablewrap"><table className="lib sg">
            <thead><tr><th>Combination</th><th>Hover time</th><th>Peak A / motor</th><th>Tip speed</th><th></th></tr></thead>
            <tbody>
              <tr className="cur"><td>{R.S}S, {R.kv} KV <small>now</small></td><td>{Math.round(R.ft * 10) / 10} min</td><td>{Math.round(R.Imax * 10) / 10} A</td><td>Mach {Math.round(R.mach * 80) / 100}</td><td /></tr>
              {sg.list.map((s) => (
                <tr key={s.label}>
                  <td>{s.label}</td>
                  <td>{Math.round(s.ft * 10) / 10} min <small className={s.dFtPct > 0 ? "up" : s.dFtPct < 0 ? "down" : ""}>{s.dFtPct > 0 ? "+" : ""}{s.dFtPct}%</small></td>
                  <td>{Math.round(s.Imax * 10) / 10} A</td><td>Mach {s.loadedMach}</td>
                  <td><button type="button" onClick={() => set(s.apply)}>Use this</button></td>
                </tr>))}
            </tbody></table></div>
          {sg.best && <p><button type="button" className="primary" onClick={() => set(sg.best!.apply)}>Use the best: {sg.best.label} ({sg.best.dFtPct > 0 ? "+" : ""}{sg.best.dFtPct}% hover time)</button></p>}
        </>)}

      {refs.length > 0 && (<>
        <h3 className="sub">Published tests near this build</h3>
        <ul className="refs">{refs.map((m, i) => (
          <li key={i}><b>{m.m}</b> · {m.prop} · {m.S}S: {m.p50?.[0] != null ? `${m.p50[0]} g at 50%, ` : ""}{m.max[0] != null ? `${m.max[0]} g max` : ""}{m.max[1] != null ? `, ${m.max[1]} A` : ""} <a href={m.src} target="_blank" rel="noopener noreferrer">source</a></li>))}</ul>
      </>)}
    </section>
  );
}
