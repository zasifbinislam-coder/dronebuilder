import { compute } from "@/lib/engine";
import { specRows } from "@/lib/buildSummary";
import type { BuildInput, BuildResult } from "@/lib/types";

export const facts = (input: BuildInput) => {
  const R = compute(input) as unknown as BuildResult & Record<string, any>;
  const rows = specRows(R);
  return { R, rows };
};

export default function BuildFacts({ input }: { input: BuildInput }) {
  const { rows } = facts(input);
  return (<dl className="rows">{rows.map(([k, v]) => (<div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>))}</dl>);
}
