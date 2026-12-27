import type { BuildResult } from "./types";

type R = BuildResult & Record<string, any>;
export interface PartLine { id: string; name: string; qty: number; spec: string; /** set when nothing separate is bought, with the reason */ included?: string }
export interface ExtraLine { id: string; name: string; qty: number }
/** unit price by part id; a missing id means "not priced yet" */
export type Prices = Record<string, number>;

const r1 = (v: number) => Math.round(v * 10) / 10;

/** The parts a build needs, one line each. Pure, so it is unit-tested. */
export function buildParts(R: R): PartLine[] {
  const perMotorEsc = Boolean(R.lift) || R.N > 4;      // big builds use one ESC per motor
  return [
    { id: "frame", name: "Frame", qty: 1, spec: `${R.N} arms, wheelbase about ${Math.round(R.W)} mm` },
    { id: "motor", name: "Motor", qty: R.N, spec: `${R.stat}, ${R.kv} KV (peak ${r1(R.Imax)} A)` },
    { id: "prop", name: "Propeller", qty: R.N, spec: `${R.D}", ${R.bl} blades, pitch ${R.pitch} (${R.N / 2} CW + ${R.N / 2} CCW)` },
    { id: "esc", name: perMotorEsc ? "ESC (one per motor)" : "ESC (4-in-1)", qty: perMotorEsc ? R.N : 1, spec: `${R.esc} A continuous, ${R.S}S or more` },
    { id: "fc", name: "Flight controller", qty: 1, spec: String(R.fc) },
    { id: "battery", name: "Battery", qty: 1, spec: `${R.bat}, ${R.C}C or more` },
    { id: "connector", name: "Battery connector", qty: 1, spec: String(R.conn) },
    { id: "wire", name: "Battery lead wire", qty: 1, spec: `${R.awgB} AWG, about 1 m red + 1 m black` },
    { id: "wiremotor", name: "Motor / arm wire", qty: R.N, spec: `${R.awgM} AWG, one red + black pair per arm` },
    { id: "cap", name: "Capacitor", qty: perMotorEsc ? R.N : 1, spec: `${R.capV} V low-ESR, ${R.capU} uF${perMotorEsc ? " (one per ESC)" : ""}` },
    { id: "pdb", name: "Power distribution / module", qty: 1, spec: String(R.pdb), ...(/none/i.test(String(R.pdb)) ? { included: "built into the ESC / AIO" } : {}) },
    { id: "bec", name: "BEC", qty: 1, spec: String(R.bec), included: "built into the FC / ESC / power module" },
  ];
}

export interface PricedLine { id: string; name: string; qty: number; spec: string; unit: number | null; total: number | null; source: "you" | "shop" | "included" | null; note: string }
/** a price found online for a part id */
export type AutoPrices = Record<string, { price: number; note: string }>;

/** Join lines with prices. Unpriced lines have null and are left out of the total, never counted as zero. */
export function priceLines(parts: PartLine[], extras: ExtraLine[], prices: Prices, auto: AutoPrices = {}): { lines: PricedLine[]; total: number; unpriced: number } {
  const all = [...parts, ...extras.map((e) => ({ ...e, spec: "added by you" }))];
  const lines = all.map((p) => {
    // a price you typed always wins over one found online
    const u = prices[p.id], a = auto[p.id];
    const mine = typeof u === "number" && Number.isFinite(u) && u >= 0;
    const theirs = !mine && a && Number.isFinite(a.price) && a.price >= 0;
    const inc = !mine && !theirs && "included" in p && !!(p as PartLine).included;     // nothing to buy: counts as priced at 0
    const unit = mine ? u : theirs ? a.price : inc ? 0 : null;
    return { ...p, unit, total: unit == null ? null : Math.round(unit * p.qty * 100) / 100,
      source: (mine ? "you" : theirs ? "shop" : inc ? "included" : null) as PricedLine["source"], note: theirs ? a.note : inc ? String((p as PartLine).included) : "" };
  });
  return { lines, total: Math.round(lines.reduce((s, l) => s + (l.total ?? 0), 0) * 100) / 100, unpriced: lines.filter((l) => l.unit == null).length };
}

const csvCell = (v: string | number | null) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;            // stop spreadsheet formula injection from a part name
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function toCsv(name: string, lines: PricedLine[], total: number, currency: string): string {
  const rows: (string | number | null)[][] = [["Part", "Qty", "Spec", `Unit price (${currency})`, `Total (${currency})`, "Price source"]];
  for (const l of lines) rows.push([l.name, l.qty, l.spec, l.unit, l.total, l.source === "you" ? "you entered" : l.source === "shop" ? l.note : l.source === "included" ? `included: ${l.note}` : ""]);
  rows.push(["Total", "", "", "", total, ""]);
  return `${csvCell(name)}\n` + rows.map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}

export function toText(name: string, lines: PricedLine[], total: number, currency: string, unpriced: number): string {
  const pad = (s: string, n: number) => s.length >= n ? s : s + " ".repeat(n - s.length);
  const out = [name, "=".repeat(Math.max(name.length, 8)), ""];
  for (const l of lines) out.push(`${pad(l.name, 30)} ${pad(`x${l.qty}`, 4)} ${l.unit == null ? "(no price)" : `${l.unit} ${currency} each = ${l.total} ${currency}`}\n    ${l.spec}${l.source === "shop" ? `\n    found: ${l.note}` : l.source === "included" ? `\n    included: ${l.note}` : ""}`);
  out.push("", `Total: ${total} ${currency}${unpriced ? `  (${unpriced} line${unpriced > 1 ? "s" : ""} without a price are not included)` : ""}`);
  return out.join("\n") + "\n";
}
