import { ESCS } from "./engine";
import type { BuildResult } from "./types";

export interface Issue { level: "error" | "warn" | "info"; part: "motor" | "esc" | "battery" | "frame"; text: string }
type R = BuildResult & Record<string, any>;

const up = (x: number) => ESCS.find((v: number) => v >= x) ?? ESCS[ESCS.length - 1];
const r1 = (v: number) => Math.round(v * 10) / 10;

/** Compatibility checks between the parts of a build. Pure, so it is unit-tested. */
export function checkBuild(R: R): Issue[] {
  const out: Issue[] = [];
  const need = 1.2 * R.Imax;
  if (R.esc < need) out.push({ level: "error", part: "esc", text: `ESC ${R.esc} A is below 1.2 x the peak motor current (${r1(R.Imax)} A). Use ${up(1.25 * R.Imax)} A or more.` });
  else if (R.esc > 2.5 * R.Imax) out.push({ level: "info", part: "esc", text: `ESC ${R.esc} A is much larger than needed (${r1(R.Imax)} A peak). It works, but you carry extra weight.` });
  const loaded = R.mach * 0.8;
  if (loaded > 0.85) out.push({ level: "error", part: "motor", text: `Tip speed about Mach ${r1(loaded * 100) / 100} loaded: well past the 0.7 limit. Lower the KV or the cell count.` });
  else if (loaded > 0.7) out.push({ level: "warn", part: "motor", text: `Tip speed about Mach ${r1(loaded * 100) / 100} loaded is above the 0.7 limit: noisy and inefficient. Lower the KV or the cell count.` });
  if (R.thr > 0.7) out.push({ level: "warn", part: "motor", text: `Hover needs about ${Math.round(R.thr * 100)}% throttle: very little headroom. The build is too heavy for its motors or props.` });
  if (R.ft < 3) out.push({ level: "warn", part: "battery", text: `Estimated hover time is only ${r1(R.ft)} min. Use a larger battery or a lighter build.` });
  if (R.TWR < 1.6) out.push({ level: "warn", part: "frame", text: `Thrust-to-weight ${r1(R.TWR)}:1 is low. It may not climb or recover from a gust.` });
  return out;
}
