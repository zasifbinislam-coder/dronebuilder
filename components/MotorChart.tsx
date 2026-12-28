"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { MotorTest } from "@/lib/motors";
import { weightLike } from "@/lib/plain";

const H = 340, PAD = { l: 64, r: 24, t: 20, b: 44 };
const XT = [1.5, 3, 5, 7, 10, 15, 25, 40], YT: [number, string][] = [[30, "30 g"], [100, "100 g"], [300, "300 g"], [1000, "1 kg"], [3000, "3 kg"], [10000, "10 kg"], [30000, "30 kg"]];
const lx = Math.log(1.3 / 1), hx = Math.log(50), ly = Math.log(25), hy = Math.log(50000);

/** Every published test as a dot: prop size across, thrust up. The filters above dim what does not match; the table below has the same rows. */
export default function MotorChart({ all, shown, active, onActive, hrefFor }: {
  all: MotorTest[]; shown: Set<MotorTest>; active: MotorTest | null; onActive: (m: MotorTest | null) => void; hrefFor: (m: MotorTest) => string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(1100);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const X = (d: number) => PAD.l + ((Math.log(d) - lx) / (hx - lx)) * (w - PAD.l - PAD.r);
  const Y = (g: number) => H - PAD.b - ((Math.log(g) - ly) / (hy - ly)) * (H - PAD.t - PAD.b);
  const dots = all.filter((m) => m.max[0] != null);
  const a = active && active.max[0] != null ? active : null;
  const missing = all.length - dots.length;
  return (
    <figure className="mchart">
      <div ref={box} className="plot" onMouseLeave={() => onActive(null)}>
        <svg width={w} height={H} role="group" aria-label={`${dots.length} motor tests by prop size and maximum thrust`}>
          <g className="grid" aria-hidden="true">
            {YT.map(([v, l]) => <g key={v}><line x1={PAD.l} x2={w - PAD.r} y1={Y(v)} y2={Y(v)} /><text x={PAD.l - 10} y={Y(v) + 4} textAnchor="end">{l}</text></g>)}
            {XT.filter((_, i) => w > 560 || i % 2 === 0).map((v) => <text key={v} x={X(v)} y={H - PAD.b + 20} textAnchor="middle">{v}&quot;</text>)}
            <text x={w - PAD.r} y={H - 4} textAnchor="end">Prop size</text>
          </g>
          {a && <g className="cross" aria-hidden="true"><line x1={X(a.d)} x2={X(a.d)} y1={Y(a.max[0]!)} y2={H - PAD.b} /><line x1={PAD.l} x2={X(a.d)} y1={Y(a.max[0]!)} y2={Y(a.max[0]!)} /></g>}
          {dots.map((m, i) => { const on = m === a, hit = shown.has(m); return (
            <Link key={`${m.m}|${m.prop}|${m.S}|${i}`} href={hrefFor(m)} tabIndex={hit ? 0 : -1} className={`dot${hit ? "" : " off"}${on ? " on" : ""}`}
              aria-label={`${m.m}, ${m.prop} prop, ${m.S}S: ${m.max[0]} g. Use in builder`}
              onMouseEnter={() => hit && onActive(m)} onFocus={() => onActive(m)} onBlur={() => onActive(null)}>
              <circle className="hit" cx={X(m.d)} cy={Y(m.max[0]!)} r={14} /><circle className="mark" cx={X(m.d)} cy={Y(m.max[0]!)} r={on ? 10 : 6} />
            </Link>); })}
        </svg>
        {a && <div className="tip" style={X(a.d) > w * 0.6 ? { right: w - X(a.d) + 18, top: Y(a.max[0]!) - 20 } : { left: X(a.d) + 18, top: Math.min(Y(a.max[0]!) - 20, H - 130) }}>
          <b>{a.max[0]!.toLocaleString("en-US")} g</b><span>one motor lifts {weightLike(a.max[0]!)}</span><span>{a.m}</span><span>{a.prop} prop, {a.S}S</span></div>}
      </div>
      <figcaption>Maximum thrust of one motor. Each step up the chart is about three times the thrust. Point at a dot to read it, click it to build around that motor.{missing > 0 ? ` ${missing} test${missing > 1 ? "s have" : " has"} no published maximum and ${missing > 1 ? "are" : "is"} only in the table.` : ""}</figcaption>
    </figure>
  );
}
