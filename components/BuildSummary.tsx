import type { Metric } from "@/lib/buildSummary";

/** A row of labelled numbers. Used for the build's headline figures and for the cost summary above the parts list. */
export default function BuildSummary({ metrics, label }: { metrics: Metric[]; label: string }) {
  return (
    <dl className="strip" aria-label={label}>
      {metrics.map((m) => (<div key={m.label} className={m.warn ? "warn" : undefined}><dt>{m.label}</dt><dd>{m.value}</dd></div>))}
    </dl>
  );
}
