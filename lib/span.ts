import { compute } from "./engine";
import { DEFAULT_INPUT, type BuildInput } from "./types";

/** Tip-to-tip width of a build in mm: the circle the drawing fits to its frame. Used to draw several drones to one scale. */
export function spanMm(input: Partial<BuildInput>): number {
  const R = compute({ ...DEFAULT_INPUT, ...input }) as any;
  return R.W + R.D * 25.4;
}
