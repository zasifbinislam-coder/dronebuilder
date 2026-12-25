import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { INGEST_SHOPS, getFx, ingestShop } from "@/lib/ingest";
import { pushShop } from "@/lib/catalogDb";

// Scheduled refresh of one shop's catalog rows into Supabase (see vercel.json). Vercel calls it with
// "Authorization: Bearer $CRON_SECRET". Needs CATALOG_SYNC_SECRET (write access to the catalog table only).
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(req: Request) {
  const cron = process.env.CRON_SECRET, sync = process.env.CATALOG_SYNC_SECRET;
  if (!cron || !sync) return NextResponse.json({ error: "not configured" }, { status: 503 });
  if (!same(req.headers.get("authorization") ?? "", `Bearer ${cron}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("shop");
  const shop = INGEST_SHOPS.find((s) => s.id === id);
  if (!shop) return NextResponse.json({ error: "unknown shop" }, { status: 400 });
  try {
    const { rows, read, error } = await ingestShop(shop, await getFx());
    const pushed = await pushShop(sync, shop.id, rows, { complete: !error });   // a half-read shop is saved but never used to remove rows
    return NextResponse.json({ shop: shop.id, read, rows: rows.length, ...pushed, warning: error });
  } catch (e: any) {
    return NextResponse.json({ error: String(e?.message ?? e).slice(0, 200) }, { status: 502 });
  }
}
