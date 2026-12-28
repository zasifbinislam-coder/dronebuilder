import type { BuildResult } from "./types";
import { RN } from "./engine";

export interface Metric { label: string; value: string; warn?: boolean; /** the same number in everyday words */ hint?: string }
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

/** The build's spec sheet, one [label, value] per line. Shared by the drawing's title block, the saved-build page and the compare page. */
export function specRows(R: BuildResult & Record<string, any>): [string, string][] {
  return [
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
}
