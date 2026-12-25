import { compute } from "./engine";
import { checkBuild } from "./check";
import type { BuildInput, BuildResult } from "./types";

type R = BuildResult & Record<string, any>;
const run = (i: BuildInput) => compute(i) as unknown as R;

export interface Suggestion {
  label: string;          // "4S, 2450 KV"
  S: number; kvIndex: number; kv: number;
  ft: number; dFtPct: number;   // hover time and change vs now
  Imax: number; loadedMach: number;
  apply: Partial<BuildInput>;
}

/** Which of these the user has fixed. A fixed part is never changed by a suggestion. */
export const pinned = (i: BuildInput) => ({
  cells: i.S > 0 || i.mode === "cells",
  kv: i.kvOv > 0 || i.mode === "kv",
});

/**
 * Try other cell counts and KV options for the same prop, weight and ESC rules, keep the ones with no error,
 * and rank by hover time (longest first). Only parts the user has not pinned are varied.
 */
export function suggest(input: BuildInput, limit = 3): { current: R; list: Suggestion[]; best: Suggestion | null } {
  const current = run(input);
  const pin = pinned(input);
  const S0 = current.S as number;
  const Ss = pin.cells ? [S0] : Array.from({ length: 5 }, (_, i) => S0 - 2 + i).filter((s) => s >= 1 && s <= 24);
  const kvs = pin.kv ? [-1] : [0, 1, 2];
  const seen: Suggestion[] = [];
  for (const S of Ss) for (const k of kvs) {
    const cand: BuildInput = { ...input, S, kv: k >= 0 ? k : input.kv };
    const R = run(cand);
    if (checkBuild(R).some((x) => x.level === "error")) continue;
    if (R.mach * 0.8 > 0.7) continue;                       // keep tip speed in the safe range
    const kvv = R.kv as number;
    seen.push({
      label: `${R.S}S, ${kvv >= 1e4 ? kvv / 1e3 + "k" : kvv} KV`, S: R.S, kvIndex: R.kvi, kv: kvv,
      ft: R.ft, dFtPct: current.ft > 0 ? Math.round(((R.ft - current.ft) / current.ft) * 100) : 0,
      Imax: R.Imax, loadedMach: Math.round(R.mach * 0.8 * 100) / 100,
      apply: { S: R.S, ...(pin.kv ? {} : { kv: R.kvi, kvOv: 0 }) },
    });
  }
  // unique by (S, kv) and not the build you already have
  const uniq = new Map(seen.map((s) => [`${s.S}/${s.kv}`, s]));
  uniq.delete(`${current.S}/${current.kv}`);
  const list = [...uniq.values()].sort((a, b) => b.ft - a.ft || a.Imax - b.Imax).slice(0, limit);
  const best = list.length && list[0].ft > current.ft * 1.01 ? list[0] : null;
  return { current, list, best };
}
