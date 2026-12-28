import Link from "next/link";
import MiniDrone from "@/components/MiniDrone";
import PageHead from "@/components/PageHead";
import { summaryMetrics } from "@/lib/buildSummary";
import { compute } from "@/lib/engine";
import { plainHints } from "@/lib/plain";
import { PRESETS, presetHref } from "@/lib/presets";
import { spanMm } from "@/lib/span";
import { DEFAULT_INPUT } from "@/lib/types";

export const metadata = { title: "Presets: real-world drone builds" };

const BANANA = 190;
const items = PRESETS.map((p) => {
  const R = compute({ ...DEFAULT_INPUT, ...p.input }) as any, hints = plainHints(R);
  return { ...p, span: spanMm(p.input), size: p.name.match(/^[\d.]+(\s?mm|")/)?.[0] ?? p.name, stats: summaryMetrics(R).slice(0, 3).map((m, i) => ({ ...m, hint: hints[i] })) };
});
const total = items.reduce((t, p) => t + p.span, BANANA);
/** 84% of the row is drone, the rest is the gaps between them. The drawing fills 470 of its 480 units. */
const width = (mm: number) => `${(mm / total) * 84}%`;

export default function PresetsPage() {
  return (
    <main id="main" className="page">
      <PageHead title="Presets" lead="Six real kinds of drone, drawn at the same scale. Pick one to open it in the builder and make it yours.">
        <div className="lineup-scroll"><ul className="lineup">
          {items.map((p) => (
            <li key={p.id} style={{ width: width(p.span * (480 / 470)) }}>
              <Link href={presetHref(p)} aria-label={`${p.name}, ${Math.round(p.span)} mm across`}><MiniDrone input={p.input} label="" /><span>{p.size}</span></Link>
            </li>))}
          <li style={{ width: width(BANANA) }}>
            <svg viewBox="0 0 190 80" role="img" aria-label="A banana, 190 mm, for scale"><path d="M2 10 Q95 95 188 2 Q95 55 2 10Z" fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" /></svg><span>banana</span>
          </li>
        </ul></div>
      </PageHead>
      <ul className="wrap presets">
        {items.map((p) => (
          <li key={p.id}>
            <Link href={presetHref(p)} className="preset">
              <MiniDrone input={p.input} label={`${p.name} top view`} />
              <div className="what"><h2>{p.name}</h2><p>{p.blurb}</p></div>
              <dl>{p.stats.map((m) => <div key={m.label}><dt>{m.label}</dt><dd>{m.value}<small>{m.hint}</small></dd></div>)}</dl>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
