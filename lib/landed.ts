import { first } from "./webParams";

/** Landed cost in Bangladesh: what a part costs after FX, import duty, VAT and shipping. An estimate: the rates are editable inputs. */
export type LandedSettings = { duty: number; vat: number; ship: number };
// Duty 14% is a placeholder from a secondary source (average, max 25%); the NBR tariff for each part was not verified. VAT 15% is the import VAT.
export const DEFAULT_LANDED: LandedSettings = { duty: 14, vat: 15, ship: 0 };
const LIMITS = { duty: 100, vat: 100, ship: 1000 } as const;

export function parseLanded(sp: Record<string, string | string[] | undefined>): LandedSettings {
  const pick = (key: keyof LandedSettings) => {
    const raw = first(sp[key]);
    const v = Number(raw);
    return raw != null && raw.trim() !== "" && Number.isFinite(v) && v >= 0 && v <= LIMITS[key] ? v : DEFAULT_LANDED[key];
  };
  return { duty: pick("duty"), vat: pick("vat"), ship: pick("ship") };
}

/** Query-string fragment (leading &) for the values that differ from the defaults. */
export function landedParams(s: LandedSettings): string {
  return (["duty", "vat", "ship"] as const).filter((k) => s[k] !== DEFAULT_LANDED[k]).map((k) => `&${k}=${s[k]}`).join("");
}

export function landedBdt(usd: number | null, rate: number | null, s: LandedSettings): number | null {
  if (usd == null || rate == null) return null;
  return (usd + s.ship) * rate * (1 + s.duty / 100) * (1 + s.vat / 100);
}
