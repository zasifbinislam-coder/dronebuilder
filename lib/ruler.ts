import type { BuildInput } from "./types";

/** A logarithmic ruler: small sizes get as much room as big ones. */
export interface Ruler { min: number; max: number; step: number; ticks: [number, string][] }

export const RULERS: Record<BuildInput["mode"], Ruler> = {
  prop: { min: 1.2, max: 40, step: 0.1, ticks: [[31 / 25.4, "31 mm"], [2, '2"'], [3, '3"'], [5, '5"'], [7, '7"'], [10, '10"'], [15, '15"'], [22, '22"'], [32, '32"']] },
  wb: { min: 30, max: 2500, step: 1, ticks: [[50, "50 mm"], [100, "100"], [200, "200"], [500, "500"], [1000, "1 m"], [2000, "2 m"]] },
  kv: { min: 50, max: 40000, step: 10, ticks: [[100, "100"], [300, "300"], [1000, "1k"], [3000, "3k"], [10000, "10k"], [30000, "30k"]] },
  esc: { min: 3, max: 300, step: 1, ticks: [[5, "5 A"], [10, "10"], [20, "20"], [50, "50"], [100, "100"], [200, "200"]] },
  weight: { min: 10, max: 120000, step: 5, ticks: [[50, "50 g"], [250, "250 g"], [1000, "1 kg"], [5000, "5 kg"], [25000, "25 kg"], [100000, "100 kg"]] },
  cells: { min: 1, max: 24, step: 1, ticks: [[1, "1S"], [2, "2S"], [3, "3S"], [4, "4S"], [6, "6S"], [8, "8S"], [12, "12S"], [16, "16S"], [24, "24S"]] },
};

const clamp = (r: Ruler, v: number) => Math.min(r.max, Math.max(r.min, v));

/** Value to slider position, 0 to 1000. */
export const toPos = (r: Ruler, v: number) => Math.round((Math.log(clamp(r, v) / r.min) / Math.log(r.max / r.min)) * 1000);

/** Slider position to a value, rounded to the ruler's step or three significant figures, whichever is coarser. */
export function fromPos(r: Ruler, p: number): number {
  const v = r.min * Math.pow(r.max / r.min, p / 1000);
  const q = Math.max(r.step, Math.pow(10, Math.floor(Math.log10(v)) - 2));
  return clamp(r, Number((Math.round(v / q) * q).toFixed(2)));
}

/** The small unlabelled marks: 1 to 9 in every decade. */
export function minorTicks(r: Ruler): number[] {
  const out: number[] = [];
  for (let d = Math.floor(Math.log10(r.min)); d <= Math.log10(r.max); d++)
    for (let k = 1; k <= 9; k++) { const v = k * 10 ** d; if (v >= r.min && v <= r.max) out.push(v); }
  return out;
}
