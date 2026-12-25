import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// Real Postgres (WASM) with the real migration. Supabase's auth schema is stubbed:
// auth.uid() / auth.jwt() read the same settings PostgREST sets from the request JWT.
const STUB = `
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create role anon nologin; create role authenticated nologin;
grant usage on schema auth to anon, authenticated;
grant execute on all functions in schema auth to anon, authenticated;
`;

let db: PGlite;
let A: string, B: string;

async function as(who: "anon" | { id: string; admin?: boolean } | "owner") {
  await db.exec("reset role");
  if (who === "owner") { await db.exec("select set_config('request.jwt.claims','',false), set_config('request.jwt.claim.sub','',false)"); return; }
  if (who === "anon") { await db.exec("select set_config('request.jwt.claims','',false), set_config('request.jwt.claim.sub','',false)"); await db.exec("set role anon"); return; }
  const claims = JSON.stringify({ sub: who.id, role: "authenticated", app_metadata: who.admin ? { role: "admin" } : {} });
  await db.query("select set_config('request.jwt.claims',$1,false), set_config('request.jwt.claim.sub',$2,false)", [claims, who.id]);
  await db.exec("set role authenticated");
}
const state = (extra = {}) => JSON.stringify({ mode: "prop", val: 5, N: 4, ...extra });
const add = (name: string, pub = false, uid?: string) =>
  db.query(`insert into public.builds (name, mode, value, state, is_public ${uid ? ", user_id" : ""}) values ($1,'prop',5,$2::jsonb,$3 ${uid ? ",$4" : ""}) returning id, slug`,
    uid ? [name, state(), pub, uid] : [name, state(), pub]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUB);
  // every migration, in order, exactly as the project gets them
  const dir = new URL("../supabase/migrations/", import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(new URL(f, dir), "utf8"));
  A = (await db.query<{ id: string }>("insert into auth.users (email) values ('a@example.com') returning id")).rows[0].id;
  B = (await db.query<{ id: string }>("insert into auth.users (email) values ('b@example.com') returning id")).rows[0].id;
});

describe("accounts", () => {
  it("creates a profile row for every new user", async () => {
    await as("owner");
    const r = await db.query("select id, display_name from public.profiles order by display_name");
    expect(r.rows.map((x: any) => x.display_name)).toEqual(["a", "b"]);
  });
  it("a user sees only their own profile and cannot edit another's", async () => {
    await as({ id: A });
    expect((await db.query("select id from public.profiles")).rows).toHaveLength(1);
    const upd = await db.query("update public.profiles set display_name = 'hacked' where id = $1", [B]);
    expect(upd.affectedRows).toBe(0);
  });
  it("a user cannot change columns other than display_name", async () => {
    await as({ id: A });
    await expect(db.query("update public.profiles set created_at = now() where id = $1", [A])).rejects.toThrow(/permission denied/);
  });
  it("signed-out visitors see no profiles", async () => {
    await as("anon");
    await expect(db.query("select * from public.profiles")).rejects.toThrow(/permission denied/);
  });
});

describe("builds: isolation between two users", () => {
  let aPrivate: { id: string; slug: string }, aPublic: { id: string; slug: string };
  it("a user can create and read their own builds", async () => {
    await as({ id: A });
    aPrivate = (await add("A private")).rows[0] as any;
    aPublic = (await add("A public", true)).rows[0] as any;
    expect((await db.query("select * from public.builds")).rows).toHaveLength(2);
  });
  it("user_id defaults to the caller, it is not chosen by the client", async () => {
    await as({ id: A });
    const r = await db.query("select user_id from public.builds where id = $1", [aPrivate.id]);
    expect((r.rows[0] as any).user_id).toBe(A);
  });
  it("another user cannot see a private build", async () => {
    await as({ id: B });
    const r = await db.query("select name from public.builds order by name");
    expect(r.rows.map((x: any) => x.name)).toEqual(["A public"]);
    expect((await db.query("select * from public.builds where id = $1", [aPrivate.id])).rows).toHaveLength(0);
  });
  it("another user cannot update or delete someone else's build", async () => {
    await as({ id: B });
    expect((await db.query("update public.builds set name = 'x' where id = $1", [aPublic.id])).affectedRows).toBe(0);
    expect((await db.query("delete from public.builds where id = $1", [aPublic.id])).affectedRows).toBe(0);
    await as("owner");
    expect((await db.query("select name from public.builds where id = $1", [aPublic.id])).rows).toHaveLength(1);
  });
  it("cannot insert a build as someone else (mass assignment of user_id)", async () => {
    await as({ id: B });
    await expect(add("forged", false, A)).rejects.toThrow(/row-level security/);
  });
  it("cannot hand a build to another user by updating user_id", async () => {
    await as({ id: A });
    await expect(db.query("update public.builds set user_id = $1 where id = $2", [B, aPrivate.id])).rejects.toThrow(/permission denied|row-level security/);
  });
  it("signed-out visitors read public builds only, and cannot write", async () => {
    await as("anon");
    const r = await db.query("select name, slug from public.builds");
    expect(r.rows.map((x: any) => x.name)).toEqual(["A public"]);
    await expect(add("anon build")).rejects.toThrow(/permission denied|row-level security/);
  });
  it("a public build is found by its slug, a private one is not", async () => {
    await as("anon");
    expect((await db.query("select 1 from public.builds where slug = $1", [aPublic.slug])).rows).toHaveLength(1);
    expect((await db.query("select 1 from public.builds where slug = $1", [aPrivate.slug])).rows).toHaveLength(0);
  });
  it("unsharing hides it again", async () => {
    await as({ id: A });
    await db.query("update public.builds set is_public = false where id = $1", [aPublic.id]);
    await as("anon");
    expect((await db.query("select 1 from public.builds")).rows).toHaveLength(0);
  });
  it("updated_at moves on update", async () => {
    await as({ id: A });
    const before = (await db.query<any>("select updated_at from public.builds where id=$1", [aPrivate.id])).rows[0].updated_at;
    await new Promise((r) => setTimeout(r, 20));
    await db.query("update public.builds set name='renamed' where id=$1", [aPrivate.id]);
    const after = (await db.query<any>("select updated_at from public.builds where id=$1", [aPrivate.id])).rows[0].updated_at;
    expect(+new Date(after)).toBeGreaterThan(+new Date(before));
  });
});

describe("grants: columns a user may not change", () => {
  it("cannot move a build to another user, change its slug or created_at, even though the row is theirs", async () => {
    await as({ id: A });
    const own = (await db.query<any>("select id from public.builds limit 1")).rows[0].id;
    for (const col of ["user_id", "slug", "created_at", "id"]) {
      const val = col === "user_id" || col === "id" ? "gen_random_uuid()" : col === "slug" ? "'hacked'" : "now()";
      await expect(db.query(`update public.builds set ${col} = ${val} where id = $1`, [own])).rejects.toThrow(/permission denied/);
    }
    await expect(db.query("update public.builds set name = 'fine' where id = $1", [own])).resolves.toBeTruthy();
  });
  it("cannot insert or delete profile rows directly", async () => {
    await as({ id: A });
    await expect(db.query("insert into public.profiles (id) values (gen_random_uuid())")).rejects.toThrow(/permission denied/);
    await expect(db.query("delete from public.profiles")).rejects.toThrow(/permission denied/);
  });
});

describe("builds: input limits", () => {
  it("rejects a bad mode, empty name, oversized state and non-object state", async () => {
    await as({ id: B });
    await expect(db.query("insert into public.builds (name,mode,value,state) values ('n','bogus',1,'{}')")).rejects.toThrow(/check/);
    await expect(db.query("insert into public.builds (name,mode,value,state) values ('','prop',1,'{}')")).rejects.toThrow(/check/);
    await expect(db.query("insert into public.builds (name,mode,value,state) values ('n','prop',1,$1::jsonb)", [JSON.stringify({ x: "y".repeat(5000) })])).rejects.toThrow(/check/);
    await expect(db.query("insert into public.builds (name,mode,value,state) values ('n','prop',1,'[1]')")).rejects.toThrow(/check/);
  });
  it("caps each user at 100 builds, and the cap is per user", async () => {
    await as({ id: B });
    const have = (await db.query<any>("select count(*)::int c from public.builds")).rows[0].c; // B's own only (A's are private/unshared)
    for (let i = have; i < 100; i++) await add(`b${i}`);
    await expect(add("one too many")).rejects.toThrow(/build limit/);
    await as({ id: A });
    await expect(add("A still can")).resolves.toBeTruthy();
  });
});

describe("motor library", () => {
  it("anyone can read, ordinary users cannot write, admins can", async () => {
    await as({ id: A, admin: true });
    await db.query("insert into public.motors (name, kv, source_url) values ('Test 2207 1855KV', 1855, 'https://example.com/m')");
    await as("anon");
    expect((await db.query("select name from public.motors where name like 'Test%'")).rows).toHaveLength(1);
    expect((await db.query("select name from public.motors")).rows.length).toBeGreaterThan(1);       // the seeded library is public too
    await expect(db.query("insert into public.motors (name, source_url) values ('x','https://x.y')")).rejects.toThrow(/permission denied/);
    await as({ id: B });
    await expect(db.query("insert into public.motors (name, source_url) values ('x','https://x.y')")).rejects.toThrow(/row-level security/);
    expect((await db.query("update public.motors set kv = 1 where name like 'Test%'")).affectedRows).toBe(0);
    expect((await db.query("delete from public.motors")).affectedRows).toBe(0);
  });
  it("test rows follow the same rule and need an http(s) source", async () => {
    await as({ id: A, admin: true });
    const id = (await db.query<any>("select id from public.motors where name like 'Test%'")).rows[0].id;
    await db.query("insert into public.motor_tests (motor_id, prop, cells, max_thrust_g, source_url) values ($1,'5140',6,1436,'https://example.com/t')", [id]);
    await expect(db.query("insert into public.motor_tests (motor_id, prop, cells, source_url) values ($1,'x',6,'javascript:alert(1)')", [id])).rejects.toThrow(/check/);
    await as({ id: B });
    expect((await db.query("select 1 from public.motor_tests where motor_id = $1", [id])).rows).toHaveLength(1);
    await expect(db.query("insert into public.motor_tests (motor_id, prop, cells, source_url) values ($1,'x',6,'https://x.y')", [id])).rejects.toThrow(/row-level security/);
  });
});

describe("catalog", () => {
  const SECRET = "test-secret-0123456789abcdef-long";
  const row = (name: string, extra = {}) => ({ k: "motor", name, url: "https://shop.example/p/" + name.replace(/\W+/g, "-"), price: 100, currency: "USD", usd: 100, in_stock: true, specs: { kv: 130 }, ...extra });
  const sync = (secret: string, shop: string, rows: unknown[], started: string | null = null, finish = false) =>
    db.query("select public.catalog_sync($1,$2,$3::jsonb,$4::timestamptz,$5) as n", [secret, shop, JSON.stringify(rows), started, finish]);
  beforeAll(async () => {
    await as("owner");
    await db.exec(`insert into public.catalog_sync_secret values (encode(sha256(convert_to('${SECRET}','utf8')),'hex'))`);
  });
  it("rejects a wrong or short secret, and writes nothing", async () => {
    await as("anon");
    await expect(sync("wrong-wrong-wrong-wrong-wrong-xx", "s1", [row("A")])).rejects.toThrow(/bad sync secret/);
    await expect(sync("short", "s1", [row("A")])).rejects.toThrow(/bad sync secret/);
    await as("owner");
    expect((await db.query("select count(*)::int c from public.catalog_items")).rows[0]).toEqual({ c: 0 });
  });
  it("lets anon sync with the right secret, then read the rows", async () => {
    await as("anon");
    expect((await sync(SECRET, "s1", [row("A"), row("B")])).rows[0]).toEqual({ n: 2 });
    expect((await db.query("select name from public.catalog_items order by name")).rows).toEqual([{ name: "A" }, { name: "B" }]);
  });
  it("updates a row in place instead of duplicating it", async () => {
    await as("anon");
    await sync(SECRET, "s1", [row("A", { usd: 90, price: 90 })]);
    expect((await db.query("select usd::float from public.catalog_items where name='A'")).rows).toEqual([{ usd: 90 }]);
    expect((await db.query("select count(*)::int c from public.catalog_items")).rows[0]).toEqual({ c: 2 });
  });
  it("finish removes only that shop's rows not seen in this run", async () => {
    await as("anon");
    await sync(SECRET, "s2", [row("Other")]);
    await as("owner");
    const started = (await db.query<{ t: string }>("select now()::text t")).rows[0].t;
    await db.exec("select pg_sleep(0.05)");
    await as("anon");
    await sync(SECRET, "s1", [row("A")]);                    // A seen again, B not
    await sync(SECRET, "s1", [], started, true);
    expect((await db.query("select name from public.catalog_items order by name")).rows).toEqual([{ name: "A" }, { name: "Other" }]);
  });
  it("cannot write the table or read the secret directly", async () => {
    await as("anon");
    await expect(db.query("insert into public.catalog_items (uid,k,name,shop,url,currency) values ('x','motor','x','s','https://x','USD')")).rejects.toThrow(/permission denied/);
    await expect(db.query("update public.catalog_items set usd = 1")).rejects.toThrow(/permission denied/);
    await expect(db.query("delete from public.catalog_items")).rejects.toThrow(/permission denied/);
    await expect(db.query("select * from public.catalog_sync_secret")).rejects.toThrow(/permission denied/);
    await as({ id: A, admin: true });
    await expect(db.query("delete from public.catalog_items")).rejects.toThrow(/permission denied/);
  });
  it("rejects malformed rows", async () => {
    await as("anon");
    await expect(sync(SECRET, "s1", [row("Bad", { k: "toaster" })])).rejects.toThrow();
    await expect(sync(SECRET, "s1", [row("Bad", { url: "http://insecure" })])).rejects.toThrow();
    await expect(sync(SECRET, "s1", [row("Bad", { price: -5 })])).rejects.toThrow();
  });
});
