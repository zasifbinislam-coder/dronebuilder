import type { BuildResult } from "./types";

export interface Metric { label: string; value: string; warn?: boolean }
const r1 = (v: number) => Math.round(v * 10) / 10;

/** The headline numbers of a build, from the engine result. No new maths: every figure is already in R. */
export function summaryMetrics(R: BuildResult & Record<string, any>): Metric[] {
  return [
    { label: "Weight", value: `${Math.round(R.AUW)} g` },
    { label: "Thrust-to-weight", value: `${r1(R.TWR)} : 1` },
    { label: "Hover", value: `${r1(R.Ih)} A, ${r1(R.ft)} min` },
    { label: "Peak current", value: `${r1(R.Itot)} A` },
  ];
}
