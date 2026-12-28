"use client";
import { useEffect, useState } from "react";
import MiniDrone from "./MiniDrone";
import { LAST_KEY } from "@/lib/builds";
import { summaryMetrics } from "@/lib/buildSummary";
import { compute, RN } from "@/lib/engine";
import { parseInput } from "@/lib/share";
import type { BuildInput } from "@/lib/types";

/** The build this browser remembers, so signing in shows what you are about to keep. */
export default function LastBuild() {
  const [input, setInput] = useState<BuildInput | null>(null);
  useEffect(() => { let q = ""; try { q = localStorage.getItem(LAST_KEY) ?? ""; } catch {} setInput(parseInput(q)); }, []);
  if (!input) return null;
  const R = compute(input) as any;
  return (
    <aside className="last">
      <MiniDrone input={input} label="Your current build, top view" />
      <p><b>{R.D}&quot; {(RN as Record<string, string>)[R.role]}</b><br />{summaryMetrics(R).slice(0, 2).map((m) => m.value).join(", ")}. The build you are working on.</p>
    </aside>
  );
}
