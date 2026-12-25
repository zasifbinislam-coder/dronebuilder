import type { BuildInput } from "./types";
import { toQuery } from "./share";
import { DEFAULT_INPUT } from "./types";

export interface Preset { id: string; name: string; blurb: string; input: Partial<BuildInput> }

export const PRESETS: Preset[] = [
  { id: "whoop65", name: "65 mm whoop", blurb: "Indoor, 1S, ducted-size props.", input: { mode: "prop", val: 1.22, role: "whoop" } },
  { id: "freestyle5", name: '5" freestyle', blurb: "The standard FPV quad, 6S.", input: { mode: "prop", val: 5, role: "freestyle" } },
  { id: "lr7", name: '7" long range', blurb: "Efficient cruising with GPS.", input: { mode: "prop", val: 7, role: "lr" } },
  { id: "cam10", name: '10" camera', blurb: "Carries a camera payload.", input: { mode: "prop", val: 10, role: "camera" } },
  { id: "map15", name: '15" mapping', blurb: "Survey and mapping, ArduPilot.", input: { mode: "prop", val: 15, role: "camera" } },
  { id: "agri32", name: '32" agriculture hexa', blurb: "Spray / heavy lift, 6 motors.", input: { mode: "prop", val: 32, N: 6, role: "heavy" } },
];

export const presetHref = (p: Preset) => {
  const q = toQuery({ ...DEFAULT_INPUT, ...p.input });
  return q ? `/?${q}` : "/";
};
