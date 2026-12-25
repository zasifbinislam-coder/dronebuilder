export type Mode = "prop" | "wb" | "kv" | "esc" | "weight" | "cells";
export type Firmware = "auto" | "bf" | "inav" | "ap" | "px4";
export type Chem = "lipo" | "hv" | "li";

/** Input state, same shape the page used (`st`). */
export interface BuildInput {
  mode: Mode;
  val: number;
  N: number;          // number of motors
  role: string;       // "" = auto
  S: number;          // cells, 0 = suggested
  kv: number;         // index into the suggested KV list
  prop: number;       // chosen prop (wheelbase mode only)
  fw: Firmware;
  bf: string;
  chem: Chem;
  esct: string;
  auw: number;        // user weight in g, 0 = estimate
  kvOv: number;
  escOv: number;
  mahOv: number;
  ft: number;
  mg: number;         // weight of one motor in g, 0 = not chosen
  ir: number;         // winding resistance of one motor in mOhm, 0 = typical for the class
}

export const DEFAULT_INPUT: BuildInput = {
  mode: "prop", val: 5, N: 4, role: "", S: 0, kv: 1, prop: 0, fw: "auto", bf: "2512",
  chem: "lipo", esct: "1", auw: 0, kvOv: 0, escOv: 0, mahOv: 0, ft: 0, mg: 0, ir: 0,
};

/** The fields of compute()'s result that callers rely on. The engine returns more. */
export interface BuildResult {
  w: string[];        // warnings
  D: number;          // prop diameter, inches
  W: number;          // wheelbase, mm
  N: number;
  S: number;
  kv: number;
  esc: number;        // ESC rating, A
  AUW: number;        // all-up weight, g
  Tmax: number;
  TWR: number;
  thr: number;        // hover throttle 0..1
  ft: number;         // flight time, minutes
  fwName: string;
  fwNote: string;
  flight: string;     // firmware config / CLI text
  [k: string]: unknown;
}
