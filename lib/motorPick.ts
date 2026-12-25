import type { BuildInput } from "./types";
import type { SpecRow } from "./motorSpecs";

/** What choosing a published motor sets in the build: its KV, weight and winding resistance, and the cell count only when the current one is outside the motor's rating. */
export function pickPatch(s: SpecRow, currentS: number): { patch: Partial<BuildInput>; message: string } {
  const patch: Partial<BuildInput> = { kvOv: s.kv ?? 0, mg: s.g ?? 0, ir: s.ir ?? 0 };
  const said = [`${s.kv} KV`];
  if (s.g != null) said.push(`${s.g} g per motor`);
  if (s.ir != null) said.push(`${s.ir} mΩ`);
  let rated = "";
  if (s.s && (currentS < s.s[0] || currentS > s.s[1])) {
    patch.S = currentS < s.s[0] ? s.s[0] : s.s[1];
    said.push(`${patch.S}S`);
    rated = ` (this motor is rated ${s.s[0] === s.s[1] ? `${s.s[0]}S` : `${s.s[0]}-${s.s[1]}S`})`;
  }
  const list = said.length > 1 ? `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]}` : said[0];
  return { patch, message: `Set ${list}${rated}.${s.g == null ? " No weight published, so the weight estimate is unchanged." : ""}` };
}
