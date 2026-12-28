const r1 = (v: number) => Math.round(v * 10) / 10;

const THINGS: [number, string, string][] = [
  [5, "a coin", "coins"], [60, "an egg", "eggs"], [200, "a phone", "phones"], [1000, "a litre of water", "litres of water"],
  [15000, "a bicycle", "bicycles"], [50000, "a bag of cement", "bags of cement"],
];
/** A weight as something you have picked up: "about 3 phones". */
export function weightLike(g: number): string {
  const [w, one, many] = [...THINGS].reverse().find(([t]) => g >= t * 0.8) ?? THINGS[0];
  const n = Math.max(1, Math.round(g / w));
  return `about ${n === 1 ? one : `${n} ${many}`}`;
}

/** What a thrust-to-weight ratio feels like in the air. */
export function liftFeel(twr: number): string {
  if (twr <= 1) return "too heavy to lift off";
  if (twr < 1.5) return "barely lifts, hard to control";
  if (twr < 2.8) return "steady, made for carrying";
  if (twr < 4.5) return "smooth and calm";
  if (twr < 6.5) return "quick and playful";
  return "very fast, for practised pilots";
}

/** One plain line under each headline number, in the order summaryMetrics returns them. */
export const plainHints = (R: Record<string, any>): string[] => [
  weightLike(R.AUW), liftFeel(R.TWR), "in still air, real flights are shorter", `all ${R.N} motors flat out, ${r1(R.Imax)} A each`,
];
