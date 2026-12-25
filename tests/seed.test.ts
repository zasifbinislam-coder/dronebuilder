import { describe, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { MDB } from "../lib/motors";

const sql = (f: string) => readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), "utf8");
const STUB = `create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
create role anon nologin; create role authenticated nologin;`;

describe("motor seed", () => {
  it("loads every bundled row, once, and re-running adds nothing", async () => {
    const db = new PGlite();
    await db.exec(STUB);
    for (const f of ["0001_init.sql", "0002_motor_test_extras.sql", "0003_seed_motors.sql"]) await db.exec(sql(f));
    const count = async () => (await db.query<any>("select (select count(*) from public.motors)::int m, (select count(*) from public.motor_tests)::int t")).rows[0];
    const a = await count();
    expect(a.t).toBe(MDB.length);
    expect(a.m).toBe(new Set(MDB.map((r) => r.m)).size);
    await db.exec(sql("0003_seed_motors.sql"));
    expect(await count()).toEqual(a);
  });
  it("the seeded rows read back as the same numbers the app bundles", async () => {
    const db = new PGlite();
    await db.exec(STUB);
    for (const f of ["0001_init.sql", "0002_motor_test_extras.sql", "0003_seed_motors.sql"]) await db.exec(sql(f));
    const r = (await db.query<any>("select m.name, t.prop, t.prop_in::float d, t.cells, t.max_thrust_g::float mx, t.thrust50_g::float p50 from public.motor_tests t join public.motors m on m.id = t.motor_id")).rows;
    for (const x of MDB) {
      const hit = r.find((y: any) => y.name === x.m && y.prop === x.prop && y.cells === x.S);
      expect(hit, `${x.m} ${x.prop}`).toBeTruthy();
      expect(hit.d).toBe(x.d);
      expect(hit.mx).toBe(x.max[0]);
      expect(hit.p50).toBe(x.p50?.[0] ?? null);
    }
  });
});

describe("supabase/setup.sql (the one file you paste into the SQL editor)", () => {
  it("runs as a single script on an empty database, and the policies are in place", async () => {
    const db = new PGlite();
    await db.exec(STUB);
    await db.exec(readFileSync(new URL("../supabase/setup.sql", import.meta.url), "utf8"));
    const c = (await db.query<any>("select (select count(*) from public.motors)::int m, (select count(*) from public.motor_tests)::int t")).rows[0];
    expect(c.t).toBe(MDB.length);
    const pol = (await db.query<any>("select count(*)::int n from pg_policies where schemaname='public'")).rows[0].n;
    expect(pol).toBe(9);   // two on each of the four original tables, one public read on the catalog
    const rls = (await db.query<any>("select count(*)::int n from pg_tables where schemaname='public' and rowsecurity")).rows[0].n;
    expect(rls).toBe(6);   // + catalog_items and catalog_sync_secret (no policies: closed to the API)
  });
  it("is up to date with the migrations", () => {
    const bundled = readFileSync(new URL("../supabase/setup.sql", import.meta.url), "utf8");
    for (const f of ["0001_init.sql", "0002_motor_test_extras.sql", "0003_seed_motors.sql", "0004_tighten_grants.sql"]) expect(bundled).toContain(sql(f).trim());
  });
});
