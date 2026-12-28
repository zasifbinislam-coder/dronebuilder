import { ease } from "./tween";

/** What the drawing shows at one moment: sizes in mm, one angle per motor, blade rotation in degrees. */
export interface Pose { propMm: number; wbMm: number; angles: number[]; cells: number; leadMm: number; spin: number }

const TAU = Math.PI * 2;
/** Motor angles for an evenly spaced frame, front pointing up. */
export const motorAngles = (n: number) => Array.from({ length: n }, (_, i) => -Math.PI / 2 + Math.PI / n + (i * TAU) / n);
/** Diameter in mm of an AWG wire. Reads the first number of texts like "12" or "10-8". 0 when there is none. */
export function awgMm(awg: unknown): number {
  const m = String(awg ?? "").match(/\d+/);
  return m ? 0.127 * Math.pow(92, (36 - Number(m[0])) / 39) : 0;
}

/** `a` moved by whole turns so it is the closest copy of itself to `to`. */
const near = (a: number, to: number) => a + Math.round((to - a) / TAU) * TAU;
const closest = (list: number[], to: number) => list.map((a) => near(a, to)).reduce((p, q) => (Math.abs(q - to) < Math.abs(p - to) ? q : p));
const lin = (a: number, b: number, k: number) => a + (b - a) * k;
const log = (a: number, b: number, k: number) => (a > 0 && b > 0 ? a * Math.pow(b / a, k) : lin(a, b, k));

/** Blades look the same every half turn, so a change ends on one: at least one full turn on from where they are. */
export const spinTarget = (spin: number) => (Math.ceil(spin / 180) + 2) * 180;

/** The drawing part-way from one build to the next. Extra arms split off from, or close onto, the nearest arm. */
export function poseBetween(a: Pose, b: Pose, t: number): Pose {
  if (t >= 1) return b;
  const k = ease(t);
  const angles = a.angles.length <= b.angles.length
    ? b.angles.map((to) => lin(closest(a.angles, to), to, k))
    : a.angles.map((from) => lin(from, closest(b.angles, from), k));
  return { propMm: log(a.propMm, b.propMm, k), wbMm: log(a.wbMm, b.wbMm, k), angles, cells: lin(a.cells, b.cells, k), leadMm: lin(a.leadMm, b.leadMm, k), spin: lin(a.spin, b.spin, k) };
}

/** True when two poses draw the same drone (blade rotation aside). */
export const samePose = (a: Pose, b: Pose) =>
  a.propMm === b.propMm && a.wbMm === b.wbMm && a.cells === b.cells && a.leadMm === b.leadMm && a.angles.length === b.angles.length && a.angles.every((v, i) => v === b.angles[i]);
