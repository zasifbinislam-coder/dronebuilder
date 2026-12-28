"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { compute, RN } from "@/lib/engine";
import { drawDrone, MM } from "@/lib/drawing";
import { DEFAULT_INPUT, type BuildInput, type BuildResult } from "@/lib/types";
import { parseInput, toQuery } from "@/lib/share";
import { getSupabase, hasSupabase } from "@/lib/supabase";
import { LAST_KEY, PENDING_KEY, saveBuild } from "@/lib/builds";
import { download, partsList, safeName } from "@/lib/export";
import { useUser } from "./useUser";
import { useMotors } from "./useMotors";
import PartsPanel from "./PartsPanel";
import PartsList from "./PartsList";
import BuildSummary from "./BuildSummary";
import FlightDeck from "./FlightDeck";
import { plainHints } from "@/lib/plain";
import { summaryMetrics } from "@/lib/buildSummary";
import { RULERS, fromPos, minorTicks, toPos } from "@/lib/ruler";
import { awgMm, motorAngles, poseBetween, samePose, spinTarget, type Pose } from "@/lib/pose";
import { reducedMotion } from "@/lib/tween";

type Section = "frame" | "motors" | "power" | "brain" | "tune";
const SECTIONS: { id: Section; title: string; part: string; about: string }[] = [
  { id: "frame", title: "Frame", part: "frame", about: "The skeleton. It holds everything and sets how far apart the motors sit." },
  { id: "motors", title: "Motors", part: "motor", about: "They spin the props that push the drone up. KV is how fast a motor turns for each volt: big props want low KV." },
  { id: "power", title: "Power", part: "battery", about: "The battery stores the energy and the ESCs feed it to the motors. S is the number of cells: more cells, more volts." },
  { id: "brain", title: "Controller", part: "fc", about: "The brain. It reads the sensors many times a second and keeps the drone level." },
  { id: "tune", title: "Tune", part: "fc", about: "Starting settings for the flight controller. Use them when the drone is built." },
];
const PART_TO_SECTION: Record<string, Section> = { frame: "frame", motor: "motors", prop: "motors", esc: "power", battery: "power", fc: "brain" };

const D_LABEL = (R: Record<string, any>) => `${R.D}" ${(RN as Record<string, string>)[R.role] ?? ""}`.trim();
const r1 = (v: number, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const kf = (v: number) => (v >= 1e4 ? v / 1e3 + "k" : String(v));
const cut = (s: string, n = 40) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

type Row = false | null | undefined | [string, React.ReactNode, React.ReactNode?, React.ReactNode?];
function Rows({ rows }: { rows: Row[] }) {
  return (
    <dl className="rows">
      {rows.filter(Boolean).map((r) => { const [k, v, sub, tag] = r as [string, React.ReactNode, React.ReactNode?, React.ReactNode?];
        return (<div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}{tag}{sub ? <small>{sub}</small> : null}</dd></div>); })}
    </dl>
  );
}
const PinIcon = () => (<svg width="11" height="13" viewBox="0 0 11 13" aria-hidden="true"><circle cx="5.5" cy="4" r="3.2" fill="currentColor" /><path d="M5.5 7v5.5" stroke="currentColor" strokeWidth="1.5" /></svg>);
/** Solid yellow tag for values you gave; plain "why" with the rule for values we suggest. */
const Tag = ({ you, why }: { you: boolean; why: string }) =>
  you ? <span className="pin"><PinIcon /> you set this</span> : <span className="why" tabIndex={0} title={why} aria-label={`Why: ${why}`}>why</span>;

type Mode = BuildInput["mode"];
const CHIPS: { id: Mode; label: string; unit: string; step: number; min: number; max: number }[] = [
  { id: "prop", label: "Prop", unit: "in", step: 0.1, min: 1.2, max: 40 },
  { id: "wb", label: "Frame", unit: "mm wheelbase", step: 1, min: 30, max: 2500 },
  { id: "kv", label: "Motor KV", unit: "KV", step: 10, min: 50, max: 40000 },
  { id: "esc", label: "ESC", unit: "A", step: 1, min: 3, max: 300 },
  { id: "weight", label: "Weight", unit: "g", step: 5, min: 10, max: 120000 },
  { id: "cells", label: "Cells", unit: "S", step: 1, min: 1, max: 24 },
];
/** How long the drawing takes to settle on a new build. */
const SETTLE_MS = 700;

export default function Builder() {
  const [input, setInput] = useState<BuildInput>(DEFAULT_INPUT);
  const [active, setActive] = useState<Section>("frame");
  const [picked, setPicked] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 900px)");
    const f = () => setCompact(mq.matches); f(); mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  const [ready, setReady] = useState(false);

  // the link is the state: read it once on load, keep it up to date as you edit
  useEffect(() => {
    // a link wins; otherwise the last build is remembered
    let start = parseInput(window.location.search);
    if (!window.location.search) { try { const last = localStorage.getItem(LAST_KEY); if (last) start = parseInput(last); } catch {} }
    setInput(start); setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const q = toQuery(input);
    window.history.replaceState(null, "", q ? `?${q}` : window.location.pathname);
    try { localStorage.setItem(LAST_KEY, q); } catch {}
  }, [input, ready]);

  const R = useMemo(() => compute(input) as unknown as BuildResult & Record<string, any>, [input]);
  const [past, setPast] = useState<BuildInput[]>([]);
  const lastEdit = useRef({ key: "", at: 0 });
  const set = (p: Partial<BuildInput>) => {
    // dragging the ruler or typing a number is one step for Undo, not one per pixel
    const key = Object.keys(p).join(), now = Date.now(), same = key === "val" && lastEdit.current.key === key && now - lastEdit.current.at < 800;
    lastEdit.current = { key, at: now };
    if (!same) setPast((h) => [...h.slice(-49), input]);
    setInput({ ...input, ...p });
  };
  const undo = () => { lastEdit.current.key = ""; setPast((h) => { if (!h.length) return h; setInput(h[h.length - 1]); return h.slice(0, -1); }); };
  const reset = () => set({ ...DEFAULT_INPUT });
  const user = useUser();
  const feed = useMotors();
  const [saveName, setSaveName] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const save = async () => {
    const name = saveName.trim() || `${R.D}" ${(RN as Record<string, string>)[R.role as string]}`;
    const db = getSupabase();
    if (!db || !user) {
      // keep it in the browser; it is attached to the account after sign-in
      localStorage.setItem(PENDING_KEY, JSON.stringify({ name, input }));
      window.location.href = "/login"; return;
    }
    try { await saveBuild(db, name, input); setNote(`Saved "${name}" to My builds.`); setSaveName(""); }
    catch (e: any) { setNote(e?.message ?? "Could not save."); }
  };
  const copyLink = async () => { await navigator.clipboard?.writeText(window.location.href); setNote("Link copied."); };
  const title = saveName.trim() || `${D_LABEL(R)}`;
  const chip = CHIPS.find((c) => c.id === input.mode)!;
  const ruler = RULERS[input.mode];
  const [startOpen, setStartOpen] = useState(false);
  useEffect(() => { if (input.mode !== "prop") setStartOpen(true); }, [input.mode]);
  /** Switching the known value keeps the current build: seed the new field with what the engine currently shows. */
  const switchMode = (m: Mode) => {
    if (m === input.mode) return;
    const cur: Record<Mode, number> = { prop: R.D as number, wb: Math.round(R.W as number), kv: R.kv as number, esc: R.esc as number, weight: Math.round(R.AUW as number), cells: R.S as number };
    set({ mode: m, val: cur[m], S: m === "kv" ? (R.S as number) : input.S });
  };

  const highlight = picked ?? SECTIONS.find((s) => s.id === active)!.part;

  const pose = useRef<Pose | null>(null);
  useEffect(() => {
    if (!svgRef.current) return;
    const svg = svgRef.current, D = R.D as number, from = pose.current;
    const draw = (p: Pose) => { pose.current = p; drawDrone(svg, {
      ...p, n: R.N as number, sel: highlight, compact, wide: !compact,
      onPick: (id) => { setPicked(id); if (id) { setActive(PART_TO_SECTION[id]); document.getElementById("tabs")?.scrollIntoView({ block: "nearest" }); } },
      labels: {
        frame: [`${R.N} arms`, `wheelbase ~${Math.round(R.W as number)} mm`],
        motor: [cut(`${R.stat} · ${kf(R.kv as number)} KV`), `peak ${r1(R.Imax)} A each`],
        prop: [`${D}" · ${Math.round(D * MM)} mm · ${R.bl} blades`, `${(R.N as number) / 2} CW + ${(R.N as number) / 2} CCW`],
        esc: [`${R.esc} A continuous`, cut(String(R.escFw ?? ""))],
        fc: [cut(String(R.fc).split(",")[0]), `firmware: ${R.fwName}`],
        battery: [cut(String(R.bat)), `${R.C}C or more`],
      },
    }); };
    const to: Pose = { propMm: D * MM, wbMm: R.W as number, angles: motorAngles(R.N as number), cells: R.S as number, leadMm: awgMm(R.awgB), spin: 0 };
    // the first drawing and a change of highlight just appear; a changed drone moves from the old one to the new one
    if (!from || !ready || reducedMotion() || (from.spin === 0 && samePose(from, to))) { draw(to); return; }
    const end = { ...to, spin: spinTarget(from.spin) }, t0 = performance.now();
    let id = 0;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - t0) / SETTLE_MS);
      draw(t < 1 ? poseBetween(from, end, t) : to);
      if (t < 1) id = requestAnimationFrame(step);
    };
    step(t0);
    return () => cancelAnimationFrame(id);
  }, [R, highlight, compact, ready]);

  const D = R.D as number;
  /** What each tab holds right now, so the tabs themselves show the build. */
  const tabValue: Record<Section, string> = {
    frame: `${Math.round(R.W as number)} mm`, motors: `${R.N} x ${kf(R.kv as number)} KV`, power: `${R.S}S, ${R.esc} A`, brain: String(R.fwName), tune: "Settings",
  };
  const hints = plainHints(R);
  const surprise = () => { const n = [4, 4, 6, 8]; set({ ...DEFAULT_INPUT, val: fromPos(RULERS.prop, 40 + Math.random() * 920), N: n[Math.floor(Math.random() * n.length)] }); };
  const go = (id: Section) => { setActive(id); setPicked(null); };
  const onTabKey = (e: React.KeyboardEvent) => {
    const i = SECTIONS.findIndex((s) => s.id === active), last = SECTIONS.length - 1;
    const to = ({ ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i ? i - 1 : last, Home: 0, End: last } as Record<string, number>)[e.key];
    if (to === undefined) return;
    e.preventDefault(); go(SECTIONS[to].id); document.getElementById(`tab-${SECTIONS[to].id}`)?.focus();
  };
  return (
    <main id="main" className="builder">
      <section className="hero" aria-label="Size and drawing">
        <div className="hero-in">
          <div className="size">
            <h1>{D_LABEL(R)}</h1>
            <label htmlFor="val">{chip.label}</label>
            <div className="big" data-len={Math.min(6, Math.max(3, String(input.val).length))}><input id="val" type="number" min={chip.min} max={chip.max} step={chip.step} value={Number.isFinite(input.val) ? input.val : ""}
              aria-describedby="valunit" onChange={(e) => { const v = parseFloat(e.target.value); if (v > 0) set({ val: v }); }} />
              <span id="valunit">{chip.unit}</span></div>
          </div>
          <div className="stage"><svg ref={svgRef} viewBox="0 0 1240 600" role="img" aria-label={`${R.N}-motor drone with ${D} inch props`} />
            {compact && <p className="legend" aria-hidden="true">1 Frame · 2 Motor · 3 Prop · 4 ESC · 5 Controller · 6 Battery</p>}
            <FlightDeck R={R} svgRef={svgRef} />
          </div>
          <div className="opts">
            {input.mode === "kv" && (
              <div><label htmlFor="cells">Cells (S)</label>
                <select id="cells" value={R.S as number} onChange={(e) => set({ S: +e.target.value })}>
                  {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}S</option>)}
                </select></div>)}
            <div><label id="nl">Motors</label>
              <div className="seg" role="group" aria-labelledby="nl">
                {[4, 6, 8].map((n) => (<button key={n} type="button" aria-pressed={input.N === n} onClick={() => set({ N: n })}>{n}</button>))}
              </div></div>
            <div><label htmlFor="role">Use</label>
              <select id="role" value={R.role as string} onChange={(e) => set({ role: e.target.value })}>
                {(R.av as string[]).map((r) => <option key={r} value={r}>{(RN as Record<string, string>)[r]}</option>)}
              </select></div>
          <details className="fold small" open={startOpen} onToggle={(e) => setStartOpen(e.currentTarget.open)}>
            <summary>Start from something else</summary>
            <p id="knowl" className="hint" style={{ margin: "8px 0 6px" }}>I know my</p>
            <div className="chips" role="group" aria-labelledby="knowl">
              {CHIPS.map((c) => (
                <button key={c.id} type="button" aria-pressed={input.mode === c.id} onClick={() => switchMode(c.id)}>
                  {input.mode === c.id ? <PinIcon /> : null}{c.label}
                </button>))}
            </div>
          </details>
          </div>
          <div className="scale">
            <input className="ruler" type="range" min={0} max={1000} step={1} value={toPos(ruler, input.val)}
              aria-label={`${chip.label} ruler`} aria-valuetext={`${input.val} ${chip.unit}`}
              onChange={(e) => set({ val: fromPos(ruler, +e.target.value) })}
              onKeyDown={(e) => {
                // one arrow press is one real step, not a thousandth of the ruler
                const d = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as Record<string, number>)[e.key];
                if (!d) return;
                e.preventDefault();
                set({ val: Math.min(chip.max, Math.max(chip.min, Number((input.val + d * chip.step).toFixed(2)))) });
              }} />
            <div className="marks" aria-hidden="true">{minorTicks(ruler).map((v) => <i key={v} style={{ left: `${toPos(ruler, v) / 10}%` }} />)}</div>
            <div className="ticks" aria-hidden="true">{ruler.ticks.map(([v, l]) => <span key={l} style={{ left: `${toPos(ruler, v) / 10}%` }}>{l}</span>)}</div>
          </div>
          <div className="alerts">
          {(R.w as string[]).map((w) => <div key={w} className="warn">{w}</div>)}
          {input.mode !== "prop" && R.po && (
            <div className="controls" style={{ marginTop: 12 }}>
              <div><label htmlFor="pp">Prop that fits this frame</label>
                <select id="pp" value={R.D as number} onChange={(e) => set({ prop: +e.target.value })}>
                  {(R.po as { d: number; tag: string }[]).map((o) => <option key={o.d} value={o.d}>{o.d}&quot; - {o.tag}</option>)}
                </select></div>
            </div>)}
          </div>
        </div>
      </section>

      <div className="band"><BuildSummary metrics={summaryMetrics(R).map((m, i) => ({ ...m, hint: hints[i] }))} label="Build summary" /></div>

        <section className="actions" aria-label="Build actions">
          <button type="button" onClick={undo} disabled={!past.length}>Undo</button>
          <button type="button" onClick={reset}>Reset</button>
          <button type="button" onClick={surprise}>Surprise me</button>
          <input type="text" aria-label="Build name" placeholder={D_LABEL(R)} maxLength={80} value={saveName} onChange={(e) => setSaveName(e.target.value)} />
          <button type="button" className="primary" onClick={save} title={hasSupabase ? "" : "Accounts are not set up yet"} disabled={!hasSupabase}>{user ? "Save" : "Sign in to save"}</button>
          <button type="button" onClick={copyLink}>Copy link</button>
          <button type="button" onClick={() => download(`${safeName(title)}-parts.txt`, partsList(title, R))}>Parts list</button>
          <button type="button" onClick={() => download(`${safeName(title)}-${R.fwName.toLowerCase()}.txt`, String(R.flight))}>Download CLI</button>
          {note && <span className="hint" role="status">{note}</span>}
        </section>

      <div className="work">
        <section className="detail" aria-label="Your build, part by part">
          <div id="tabs" className="tabs" role="tablist" aria-label="Parts of the build" onKeyDown={onTabKey}>
            {SECTIONS.map((s) => (
              <button key={s.id} id={`tab-${s.id}`} type="button" role="tab" aria-selected={active === s.id} aria-controls="tabpanel" tabIndex={active === s.id ? 0 : -1} onClick={() => go(s.id)}>
                <b>{s.title}</b><small>{tabValue[s.id]}</small>
              </button>))}
          </div>
          <div id="tabpanel" role="tabpanel" aria-labelledby={`tab-${active}`} key={active}>
            <p className="about">{SECTIONS.find((s) => s.id === active)!.about}</p>
            {active === "frame" && <>
          <Rows rows={[
            ["Layout", ({ 4: "Quad", 6: "Hexa", 8: "Octo" } as Record<number, string>)[R.N as number] ?? `${R.N} motors`],
            ["Wheelbase", `~${Math.round(R.W as number)} mm`, R.c ? `Typical frames: ${R.c.wb} mm` : "Prop diameter / sin(180/arms) + 10% margin", <Tag you={input.mode === "wb"} why="Prop diameter / sin(180 / arms) plus a margin so neighbouring props do not touch" />],
            ["Prop", `${D}", ${R.bl} blades`, `Pitch: ${R.pitch}`, <Tag you={input.mode === "prop"} why="The largest standard prop that fits the wheelbase you gave" />],
            ["Estimated weight", `${Math.round(R.AUW as number)} g`, input.mode === "weight" ? "Your weight" : input.auw > 0 ? "Your weight" : input.mg > 0 && R.mgTypical != null && !R.lift ? `Class estimate ${Math.round(R.auwAuto as number)} g, adjusted for your ${input.mg} g motors (${R.mgTypical} g is typical here): ${R.mgDelta >= 0 ? "+" : ""}${Math.round(R.mgDelta as number)} g` : "Estimated for this class", <Tag you={input.mode === "weight" || input.auw > 0} why={R.lift ? "Motors x max thrust / target thrust-to-weight for this class" : "Typical all-up weight for this class, scaled by motor count"} />],
            ["Thrust per motor (max)", `${Math.round(R.Tmax as number)} g`],
            ["Thrust-to-weight", `${r1(R.TWR as number)} : 1`, <>Hover throttle about {Math.round((R.thr as number) * 100)}%<div className="bar"><i style={{ width: `${Math.round((R.thr as number) * 100)}%` }} /></div></>],
            ["Hover power / current", `${Math.round(R.Ph)} W / ${r1(R.Ih)} A`, `${r1(R.gw)} g/W, est. flight time ${r1(R.ft as number)} min hovering (real flying is shorter)`],
          ]} />
</>}
            {active === "motors" && <>
          <Rows rows={[
            ["Stator size", R.stat],
            ["KV", `${kf(R.kv as number)} KV`, `Options for ${R.S}S: ${(R.kvs as number[]).map(kf).join(" / ")}`, <Tag you={input.mode === "kv" || input.kvOv > 0} why="One of three KV values published for this prop size and cell count" />],
            ["Tip speed", <>Mach {r1(R.mach, 2)} no-load, ~{r1(R.mach * 0.8, 2)} loaded<div className="bar"><i style={{ width: `${Math.min(100, R.mach * 80)}%`, background: R.mach * 0.8 > 0.7 ? "var(--warn)" : undefined }} /><b style={{ left: "70%" }} /></div></>, "Red mark = 0.7 loaded, the safe limit"],
            ["Motor mount", R.c ? R.c.mount : "Per motor datasheet"],
            ["Peak current / motor", `${r1(R.Imax)} A`, `${Math.round(R.Itot)} A total at full throttle`],
            R.phys && ["Physics check at full throttle", `${Math.round(R.phys.thrustG)} g and ${r1(R.phys.amps)} A per motor`, `The class estimate above assumes ${Math.round(R.phys.classTmax)} g. This check uses measured static prop data (University of Illinois) and ${R.phys.irSource === "yours" ? "your" : "a typical"} ${r1(R.phys.irMohm)} mΩ motor, at ${r1(R.S * 3.7)} V. Checked against 6 published tests of 5 inch props, it was within about 20% on thrust, and the current read 15 to 35% high. It is only shown for props up to 5.5 inch because there is nothing published to check larger ones against. Pitch is not used.`],
          ]} />
</>}
            {active === "power" && <>
          <Rows rows={[
            ["Battery", R.bat],
            ["Voltage", `${r1(R.S * R.ch.nom)} V nominal, ${r1(R.S * R.ch.mx)} V full`, `${R.S}S pack`, <Tag you={input.mode === "cells" || input.S > 0} why={`Suggested cell counts for this size: ${(R.so as number[]).join(", ")}S`} />],
            ["C rating needed", `${R.C}C or more`],
            ["Connector", R.conn],
            ["ESC", `${R.esc} A continuous, rated for ${R.S}S+`, R.escFw, <Tag you={input.mode === "esc" || input.escOv > 0} why={R.lift ? "1.25 x peak motor current, rounded up to a standard ESC size" : "Middle of the usual ESC range for this class"} />],
            ["Battery lead wire", `${R.awgB} AWG`],
            ["Motor / arm power wire", `${R.awgM} AWG`, R.lift ? "Check voltage drop on long arm runs" : ""],
            ["Capacitor", `${R.capV} V low-ESR, ${R.capU} µF`, "At the ESC power pads"],
            ["PDB / power module", R.pdb],
            ["BEC", R.bec],
          ]} />
</>}
            {active === "brain" && <>
          <div className="controls" style={{ marginTop: 8 }}>
            <div><label htmlFor="fw">Firmware</label>
              <select id="fw" value={input.fw} onChange={(e) => set({ fw: e.target.value as BuildInput["fw"] })}>
                <option value="auto">Auto for this size</option><option value="bf">Betaflight</option><option value="inav">INAV</option><option value="ap">ArduPilot</option><option value="px4">PX4</option>
              </select></div>
          </div>
          <Rows rows={[["Flight controller", R.fc], ["Firmware", R.fwName]]} />
</>}
            {active === "tune" && <>
            <p className="note" style={{ marginTop: 4 }}>{R.fwNote}</p>
            <pre className="cli" tabIndex={0}>{R.flight}</pre>
            <button className="copy" type="button" onClick={() => navigator.clipboard?.writeText(String(R.flight))}>Copy</button>
            </>}
          </div>
        <p className="note">Every size, KV and current figure is an estimate from published manufacturer pairings and builder rules, not a measurement of your parts. Heavy-lift PID values are starting points: run AutoTune and check your motor&apos;s own thrust table before the first flight.</p>
        </section>
        <PartsPanel input={input} R={R} set={set} motors={feed.motors} />
      </div>

      <PartsList R={R} name={title} />
    </main>
  );
}
