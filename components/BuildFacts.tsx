import { compute, RN } from "@/lib/engine";
import type { BuildInput, BuildResult } from "@/lib/types";

export const facts = (input: BuildInput) => {
  const R = compute(input) as unknown as BuildResult & Record<string, any>;
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const rows: [string, string][] = [
    ["Use", (RN as Record<string, string>)[R.role] ?? String(R.role)],
    ["Prop", `${R.D}", ${R.bl} blades`],
    ["Motors", `${R.N} x ${R.stat}, ${R.kv} KV`],
    ["Wheelbase", `~${Math.round(R.W)} mm`],
    ["Battery", `${R.S}S, ${R.bat}`],
    ["ESC", `${R.esc} A`],
    ["Flight controller", String(R.fc)],
    ["Firmware", R.fwName],
    ["Weight", `${Math.round(R.AUW)} g`],
    ["Thrust-to-weight", `${r1(R.TWR)} : 1`],
    ["Hover", `${Math.round(R.Ph)} W / ${r1(R.Ih)} A`],
    ["Flight time (hover)", `${r1(R.ft)} min`],
  ];
  return { R, rows };
};

export default function BuildFacts({ input }: { input: BuildInput }) {
  const { rows } = facts(input);
  return (<dl className="rows">{rows.map(([k, v]) => (<div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>))}</dl>);
}
