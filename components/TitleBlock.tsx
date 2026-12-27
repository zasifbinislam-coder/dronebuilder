import type { BuildResult } from "@/lib/types";
import { specRows } from "@/lib/buildSummary";

/** The drawing's spec sheet, set like the title block of an engineering drawing. Hidden where the screen is too short for it. */
export default function TitleBlock({ R }: { R: BuildResult & Record<string, any> }) {
  return (
    <dl className="titleblock" aria-label="Build spec sheet">
      {specRows(R).map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
    </dl>
  );
}
