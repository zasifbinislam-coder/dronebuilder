"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { advance, batteryPct, clock, FRESH, type Flight, type Throttle } from "@/lib/flight";

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Take the build for a sped-up flight: the drone in the drawing lifts, its props run and its battery empties. */
export default function FlightDeck({ R, svgRef }: { R: Record<string, any>; svgRef: RefObject<SVGSVGElement | null> }) {
  const [mode, setMode] = useState<Throttle | null>(null);
  const [flight, setFlight] = useState<Flight>(FRESH);
  const now = useRef<Flight>(FRESH), build = useRef(R);
  useEffect(() => { build.current = R; }, [R]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !mode) return;
    svg.dataset.fly = mode;
    let id = 0, last = performance.now();
    const step = (t: number) => {
      now.current = advance(now.current, build.current, mode, Math.min(0.1, Math.max(0, t - last) / 1000)); last = t;
      const pct = batteryPct(now.current);
      svg.style.setProperty("--charge", String(pct / 100));
      svg.classList.toggle("low", pct <= 35);
      setFlight(now.current);
      if (now.current.left > 0) id = requestAnimationFrame(step); else setMode(null);
    };
    id = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(id); delete svg.dataset.fly; };
  }, [mode, svgRef]);

  const flown = flight.minutes > 0, empty = flight.left === 0;
  const takeOff = () => { now.current = FRESH; setFlight(FRESH); setMode("hover"); };
  return (
    <div className="deck">
      {!mode ? (<>
        <button type="button" className="primary" onClick={takeOff}>{flown ? "Fly again" : "Take off"}</button>
        <p role="status">{empty ? <>Landed after <b>{clock(flight.minutes)}</b> with 20% battery left, which is when you should land.</>
          : flown ? <>Landed after <b>{clock(flight.minutes)}</b> with {batteryPct(flight)}% battery left.</> : "Watch how long the battery lasts."}</p>
      </>) : (<>
        <div className="seg" role="group" aria-label="Throttle">
          <button type="button" aria-pressed={mode === "hover"} onClick={() => setMode("hover")}>Hover</button>
          <button type="button" aria-pressed={mode === "full"} onClick={() => setMode("full")}>Full throttle</button>
          <button type="button" onClick={() => setMode(null)}>Land</button>
        </div>
        <p><b>{clock(flight.minutes)}</b> flown, <b>{batteryPct(flight)}%</b> battery, <b>{r1(mode === "hover" ? R.Ih : R.Itot)} A</b><br />Time is sped up</p>
      </>)}
    </div>
  );
}
