import { z } from "zod";
import { DEFAULT_INPUT, type BuildInput } from "./types";

/** Saved/shared state is untrusted input: everything is validated and clamped before the engine sees it. */
export const InputSchema = z.object({
  mode: z.enum(["prop", "wb", "kv", "esc", "weight", "cells"]),
  val: z.number().finite().min(0.5).max(200000),
  N: z.number().int().min(3).max(8),
  role: z.string().max(20),
  S: z.number().int().min(0).max(24),
  kv: z.number().int().min(0).max(2),
  prop: z.number().min(0).max(60),
  fw: z.enum(["auto", "bf", "inav", "ap", "px4"]),
  bf: z.string().max(10),
  chem: z.enum(["lipo", "hv", "li"]),
  esct: z.string().max(2),
  auw: z.number().min(0).max(500000),
  kvOv: z.number().min(0).max(100000),
  escOv: z.number().min(0).max(1000),
  mahOv: z.number().min(0).max(1000000),
  ft: z.number().min(0).max(1000),
  mg: z.number().min(0).max(5000),
  ir: z.number().min(0).max(5000),
});

const ROLES = ["whoop", "racing", "freestyle", "cine", "lr", "camera", "heavy"];

/** Read a build from a query string. Unknown or invalid fields fall back to the default. */
export function parseInput(query: string | URLSearchParams): BuildInput {
  const q = typeof query === "string" ? new URLSearchParams(query) : query;
  const raw: Record<string, unknown> = { ...DEFAULT_INPUT };
  for (const k of Object.keys(DEFAULT_INPUT) as (keyof BuildInput)[]) {
    const v = q.get(k);
    if (v == null) continue;
    raw[k] = typeof DEFAULT_INPUT[k] === "number" ? Number(v) : v;
  }
  return sanitizeInput(raw);
}

/** Validate untrusted state (from a link or the database). Invalid fields fall back to the default. */
export function sanitizeInput(rawIn: unknown): BuildInput {
  const raw: Record<string, unknown> = { ...DEFAULT_INPUT, ...(rawIn && typeof rawIn === "object" ? (rawIn as Record<string, unknown>) : {}) };
  if (!ROLES.includes(String(raw.role))) raw.role = "";
  const r = InputSchema.safeParse(raw);
  if (r.success) return r.data as BuildInput;
  // keep whichever fields are valid on their own
  const out: Record<string, unknown> = { ...DEFAULT_INPUT };
  for (const k of Object.keys(DEFAULT_INPUT)) {
    const one = (InputSchema.shape as Record<string, z.ZodTypeAny>)[k].safeParse(raw[k]);
    if (one.success) out[k] = one.data;
  }
  return out as unknown as BuildInput;
}

/** Only the fields that differ from the default go into the link. */
export function toQuery(input: BuildInput): string {
  const q = new URLSearchParams();
  for (const k of Object.keys(DEFAULT_INPUT) as (keyof BuildInput)[]) {
    if (input[k] !== DEFAULT_INPUT[k]) q.set(k, String(input[k]));
  }
  return q.toString();
}
