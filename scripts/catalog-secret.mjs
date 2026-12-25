// Makes the catalog sync secret. Writes it to .env.local (gitignored) and prints the one SQL line to run in the
// Supabase SQL editor. Only the HASH is printed; the secret itself stays in .env.local.
import { randomBytes, createHash } from "node:crypto";
import { readFileSync, appendFileSync, existsSync } from "node:fs";
const f = new URL("../.env.local", import.meta.url);
const text = existsSync(f) ? readFileSync(f, "utf8") : "";
let secret = text.match(/^CATALOG_SYNC_SECRET=(.+)$/m)?.[1].trim();
if (!secret) { secret = randomBytes(32).toString("hex"); appendFileSync(f, `${text && !text.endsWith("\n") ? "\n" : ""}# write access to the catalog table only (not the service-role key). Server-side, never NEXT_PUBLIC_.\nCATALOG_SYNC_SECRET=${secret}\n`); console.log("Secret written to .env.local"); }
else console.log("Using the secret already in .env.local");
console.log("\nRun this once in Supabase -> SQL Editor (after the 0005 migration):\n");
console.log(`delete from public.catalog_sync_secret; insert into public.catalog_sync_secret values ('${createHash("sha256").update(secret).digest("hex")}');\n`);
