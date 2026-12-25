/** USD to BDT from the free open.er-api.com feed (updated daily, attribution required). Null when it cannot be read. */
export async function usdToBdt(): Promise<number | null> {
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD", { next: { revalidate: 43200 } });
    const j = await r.json();
    return j?.result === "success" && j.rates?.BDT > 0 ? Number(j.rates.BDT) : null;
  } catch { return null; }
}
