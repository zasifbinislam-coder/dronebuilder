"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import MiniDrone from "./MiniDrone";
import Tick from "./Tick";
import { compute, RN } from "@/lib/engine";
import { plainHints } from "@/lib/plain";
import { RULERS, fromPos, toPos } from "@/lib/ruler";
import { toQuery } from "@/lib/share";
import { DEFAULT_INPUT } from "@/lib/types";

const r1 = (v: number) => Math.round(v * 10) / 10;
const ruler = RULERS.prop;

/** The rules, in order, worked out live for whatever prop size you drag to. */
export default function Chain() {
  const [val, setVal] = useState(5);
  const input = useMemo(() => ({ ...DEFAULT_INPUT, val }), [val]);
  const R = useMemo(() => compute(input) as any, [input]);
  const q = toQuery(input);
  // [what, the answer for this size, the rule, true when the answer is a reading that may count]
  const steps: [string, string, React.ReactNode, boolean?][] = [
    ["Wheelbase", `${Math.round(R.W)} mm`, "How far apart the motors sit. Prop diameter / sin(180 / arms), plus a margin so neighbouring props do not touch. Quads and small props use typical frame sizes.", true],
    ["Prop pitch and blades", String(R.bl).replace(/^(\d+)(.*)$/, "$1 blades$2"), "Chosen by use (racing, freestyle, long range, lift), not by size alone."],
    ["Cells", `${R.S}S`, "Battery cells, and so the voltage. A default for each prop size, and you can override it."],
    ["KV", `${R.kv} KV`, "Motor turns per volt. A limit on prop tip speed turns prop size and cell count into a KV. You get three options: efficient, balanced, punchy.", true],
    ["Weight and thrust", `${Math.round(R.AUW)} g, lifts ${r1(R.TWR)} x that`, `A typical weight for this class (or your own), and a thrust target for each use. This one weighs ${plainHints(R)[0]}: ${plainHints(R)[1]}.`, true],
    ["Current", `${r1(R.Ih)} A hovering, ${Math.round(R.Itot)} A flat out`, "How much the motors draw, from thrust and voltage.", true],
    ["ESC, battery, connector, wire, capacitor", `${R.esc} A ESC, ${R.awgB} AWG wire`, "Sized for the peak current with a margin, then rounded up to a standard size."],
    ["Flight controller and firmware", String(R.fwName), "The split is at 10 inches: Betaflight or INAV below, ArduPilot or PX4 above."],
    ["Tune", "Settings to paste in", "Starting gains and filters for each firmware version, as a CLI or parameter block."],
  ];
  return (
    <div className="chain">
      <div className="chain-in">
        <label htmlFor="chain-r">Drag to change the prop</label>
        <p className="chain-num"><b>{val}</b> in</p>
        <input id="chain-r" className="ruler" type="range" min={0} max={1000} value={toPos(ruler, val)} aria-valuetext={`${val} inches`} onChange={(e) => setVal(fromPos(ruler, +e.target.value))}
          onKeyDown={(e) => { const d = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as Record<string, number>)[e.key]; if (!d) return; e.preventDefault(); setVal(Math.min(ruler.max, Math.max(ruler.min, Number((val + d * ruler.step).toFixed(1))))); }} />
        <div className="ticks" aria-hidden="true">{ruler.ticks.map(([v, l]) => <span key={l} style={{ left: `${toPos(ruler, v) / 10}%` }}>{l}</span>)}</div>
        <MiniDrone input={input} label={`${R.N}-motor drone with ${val} inch props`} />
        <p className="chain-use">{(RN as Record<string, string>)[R.role]}</p>
        <Link className="primary linklike" href={q ? `/?${q}` : "/"}>Open this one in the builder</Link>
      </div>
      <ol className="chain-steps">
        {steps.map(([k, v, why, reading]) => <li key={k}><h3>{k}</h3><p className="ans">{reading ? <Tick value={v} /> : v}</p><p className="rule">{why}</p></li>)}
      </ol>
    </div>
  );
}
