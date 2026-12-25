"use client";
import { useEffect, useRef } from "react";
import { compute } from "@/lib/engine";
import { drawDrone, MM } from "@/lib/drawing";
import { DEFAULT_INPUT, type BuildInput } from "@/lib/types";

/** Small top-view drawing of a build, no labels. */
export default function MiniDrone({ input, label }: { input: Partial<BuildInput>; label: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const R: any = compute({ ...DEFAULT_INPUT, ...input });
    drawDrone(ref.current, { propMm: R.D * MM, wbMm: R.W, n: R.N, sel: null, onPick: () => {}, mini: true });
  }, [input]);
  return <svg ref={ref} viewBox="70 90 520 470" role="img" aria-label={label} className="mini" />;
}
