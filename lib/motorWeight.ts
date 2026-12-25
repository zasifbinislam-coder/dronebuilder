import byStator from "../data/motor-weight-by-stator.json";
import irByStator from "../data/motor-ir-by-stator.json";

const WEIGHT = byStator as Record<string, number>;
const IR = irByStator as Record<string, number>;
// The data keys drop a leading zero (stator 07x02 is "702"), class descriptions keep it ("0702").
const firstStator = (text: string) => text.match(/\d{4}(?![\d.])/)?.[0]?.replace(/^0/, "") ?? null;

/** Typical weight (g) of one motor in a size class, from the first stator code in its description (e.g. "1404 (1505, 2004)"). Null when unknown. */
export function typicalMotorG(statorText: string): number | null {
  const k = firstStator(statorText);
  return k && k in WEIGHT ? WEIGHT[k] : null;
}

/** Typical winding resistance (mΩ) of a motor in a size class, same lookup. Null when unknown. */
export function typicalMotorIr(statorText: string): number | null {
  const k = firstStator(statorText);
  return k && k in IR ? IR[k] : null;
}
