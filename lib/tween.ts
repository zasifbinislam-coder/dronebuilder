/** Fast start, soft landing. */
export const ease = (t: number) => (t >= 1 ? 1 : t <= 0 ? 0 : 1 - Math.pow(1 - t, 3));

const NUM = /\d[\d,]*(?:\.\d+)?/g;
const val = (s: string) => Number(s.replace(/,/g, ""));

/** The text part-way between two readings ("100 A" to "200 A"). When the wording differs there is nothing to count, so it jumps. */
export function tweenText(from: string, to: string, t: number): string {
  if (t >= 1 || from.replace(NUM, "#") !== to.replace(NUM, "#")) return to;
  const a = from.match(NUM) ?? [];
  let i = 0;
  return to.replace(NUM, (b) => {
    const x = val(a[i++]), v = x + (val(b) - x) * t, d = b.split(".")[1]?.length ?? 0;
    return b.includes(",") ? v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : v.toFixed(d);
  });
}

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
