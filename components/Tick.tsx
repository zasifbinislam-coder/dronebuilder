"use client";
import { useEffect, useRef, useState } from "react";
import { reducedMotion, tweenText } from "@/lib/tween";

const MS = 450;
/** A reading that counts to its new value when the build changes, like a meter settling. */
export default function Tick({ value }: { value: string }) {
  const [text, setText] = useState(value);
  const shown = useRef(value);
  useEffect(() => {
    const from = shown.current;
    if (from === value) return;
    const ms = reducedMotion() ? 0 : MS, t0 = performance.now();
    let id = 0;
    const step = (now: number) => {
      const t = ms ? Math.min(1, Math.max(0, now - t0) / ms) : 1;
      shown.current = tweenText(from, value, 1 - Math.pow(1 - t, 3));
      setText(shown.current);
      if (t < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <>{text}</>;
}
