import { NextResponse } from "next/server";
import specs from "@/data/motor-specs.json";
import { searchSpecs, type SpecRow } from "@/lib/motorSpecs";

// Search over the bundled maker-published motor specs. Kept on the server so the 700 KB file is not sent to every visitor.
// Reads nothing but the search text; nothing about the user is involved.
export const dynamic = "force-dynamic";

const ROWS = (specs as unknown as { items: SpecRow[] }).items;
const LIMIT = 15;

export function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 60);
  const items = searchSpecs(ROWS, q, LIMIT);
  return NextResponse.json({ items }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
