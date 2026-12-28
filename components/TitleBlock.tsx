import type { BuildResult } from "@/lib/types";
import { specRows } from "@/lib/buildSummary";
import Tick from "./Tick";

/** Rows that are measurements and may count up or down. The rest are names and part sizes: "7 x 2207" on the way from 6 to 8 motors would be nonsense. */
const READINGS = new Set(["Wheelbase", "Weight", "Thrust-to-weight", "Hover", "Flight time (hover)"]);

/** The drawing's spec sheet, set like the title block of an engineering drawing. Hidden where the screen is too short for it. */
export default function TitleBlock({ R }: { R: BuildResult & Record<string, any> }) {
  return (
    <dl className="titleblock" aria-label="Build spec sheet">
      {specRows(R).map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{READINGS.has(k) ? <Tick value={v} /> : v}</dd></div>))}
    </dl>
  );
}
