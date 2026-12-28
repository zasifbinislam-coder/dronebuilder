/** A sped-up test flight on the engine's own numbers. Nothing here is a new estimate. */
export type Throttle = "hover" | "full";
export interface Flight { minutes: number; left: number } // left: share of the usable 80% still in the battery, 1 to 0
export const FRESH: Flight = { minutes: 0, left: 1 };

/** How long a full battery lasts on screen, in seconds. */
const SHOW: Record<Throttle, number> = { hover: 14, full: 7 };

/** Minutes a full battery lasts at this throttle. The engine lands with 20% left, and so does this. */
export function enduranceMin(R: Record<string, any>, t: Throttle): number {
  const amps = t === "hover" ? R.Ih : R.Itot;
  return t === "hover" ? R.ft : amps > 0 ? ((R.ah * 0.8) / amps) * 60 : 0;
}

export function advance(f: Flight, R: Record<string, any>, t: Throttle, seconds: number): Flight {
  const share = Math.min(f.left, seconds / SHOW[t]);
  return { minutes: f.minutes + share * enduranceMin(R, t), left: f.left - share };
}

export const clock = (min: number) => { const s = Math.round(min * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/** Battery level as a pilot reads it: 100% down to the 20% you land with. */
export const batteryPct = (f: Flight) => Math.round(20 + 80 * f.left);
