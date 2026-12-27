/** One part line, reduced to what decides whether it needs a second look before buying. */
export interface CheckItem { name: string; match: "good" | "loose" | null; available: boolean; priced: boolean; included?: boolean }
export interface BuyChecks { loose: string[]; soldOut: string[]; unpriced: string[] }

/** Names of the parts to check before buying. Parts that need no purchase are skipped. */
export function buyChecks(items: CheckItem[]): BuyChecks {
  const c: BuyChecks = { loose: [], soldOut: [], unpriced: [] };
  for (const it of items) {
    if (it.included) continue;
    if (it.match === "loose") c.loose.push(it.name);
    if (it.match !== null && !it.available) c.soldOut.push(it.name);   // sold out only means something when a product was matched
    if (!it.priced) c.unpriced.push(it.name);
  }
  return c;
}

/** "2 loose matches, 1 sold out, 3 without a price"; empty when there is nothing to check. */
export function checkSummary(c: BuyChecks): string {
  const parts: string[] = [];
  if (c.loose.length) parts.push(`${c.loose.length} loose match${c.loose.length > 1 ? "es" : ""}`);
  if (c.soldOut.length) parts.push(`${c.soldOut.length} sold out`);
  if (c.unpriced.length) parts.push(`${c.unpriced.length} without a price`);
  return parts.join(", ");
}
