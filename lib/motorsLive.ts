import type { SupabaseClient } from "@supabase/supabase-js";
import { MDB, type MotorTest } from "./motors";

/** Motor test rows from the database. Each row is checked; a bad row is skipped, never trusted. */
export async function fetchMotors(db: SupabaseClient): Promise<MotorTest[]> {
  const { data, error } = await db.from("motor_tests")
    .select("prop,prop_in,cells,max_thrust_g,max_a,thrust50_g,a50,source_url,note,motors(name)");
  if (error) throw error;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
  const out: MotorTest[] = [];
  for (const r of (data ?? []) as any[]) {
    const name = r.motors?.name, d = num(Number(r.prop_in)), S = num(r.cells);
    if (typeof name !== "string" || !d || !S || typeof r.source_url !== "string" || !/^https?:\/\//.test(r.source_url)) continue;
    const t50 = num(Number(r.thrust50_g)), a50 = num(Number(r.a50));
    out.push({ m: name, prop: String(r.prop), d, S, max: [num(Number(r.max_thrust_g)), num(Number(r.max_a))],
      p50: t50 ? [t50, a50] : null, src: r.source_url, ...(r.note ? { note: String(r.note) } : {}) });
  }
  return out;
}

export { MDB as BUNDLED_MOTORS };
