// Checks that .env.local points at a correctly set-up Supabase project. Run: npm run check:supabase
// Uses only the public anon key. It never needs, and refuses to accept, the service-role key.
import { readFileSync, existsSync } from "node:fs";

const env = {};
for (const f of [".env.local", ".env"]) {
  const p = new URL(`../${f}`, import.meta.url);
  if (!existsSync(p)) continue;
  for (const line of readFileSync(p, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in env)) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const url = (env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
let bad = 0;
const ok = (m) => console.log(`  ok    ${m}`);
const no = (m, hint) => { bad++; console.log(`  FAIL  ${m}${hint ? `\n        -> ${hint}` : ""}`); };

console.log("Supabase check");
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) { no("NEXT_PUBLIC_SUPABASE_URL missing or not like https://xxxx.supabase.co", "put it in .env.local (see .env.example)"); process.exit(1); }
ok(`url ${url}`);
if (!key) { no("NEXT_PUBLIC_SUPABASE_ANON_KEY missing", "Project Settings -> API -> anon public key"); process.exit(1); }
// A JWT payload with role service_role is the secret key: refuse it.
try {
  const role = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role;
  if (role === "service_role") { no("that is the SERVICE ROLE key. Never put it in this app.", "use the anon / publishable key instead, and rotate the service key if it was shared"); process.exit(1); }
  if (role && role !== "anon") no(`key role is "${role}", expected "anon"`);
  else ok("key is the public anon key");
} catch { ok("key accepted (publishable-style key)"); }

const H = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
const call = async (path, init = {}) => {
  try { const r = await fetch(`${url}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(15000) }); return { r, body: await r.text() }; }
  catch (e) { return { err: e }; }
};

let res = await call("motors?select=id&limit=1");
if (res.err) { no(`cannot reach the project: ${res.err.message}`, "check the URL and your internet"); process.exit(1); }
if (res.r.status === 401) { no("project rejected the key (401)", "copy the anon key again, no spaces"); process.exit(1); }
if (res.r.status === 404 || /PGRST205|does not exist/.test(res.body)) { no("table `motors` not found", "run supabase/setup.sql in the SQL editor"); process.exit(1); }
ok("tables exist");

res = await call("motor_tests?select=id,prop_in&limit=1");
if (res.r.ok && res.body !== "[]" && !/prop_in/.test(res.body)) no("motor_tests has no prop_in column", "run supabase/setup.sql again from the top on a fresh project");
const count = async (t) => { const x = await call(`${t}?select=id`, { headers: { prefer: "count=exact", range: "0-0" } }); return Number((x.r.headers.get("content-range") ?? "*/0").split("/")[1]); };
const [nm, nt] = [await count("motors"), await count("motor_tests")];
nm >= 19 && nt >= 26 ? ok(`motor library seeded (${nm} motors, ${nt} tests)`) : no(`motor library looks empty (${nm} motors, ${nt} tests)`, "the 0003 seed part of supabase/setup.sql did not run");

// Row-level security, as a signed-out visitor
res = await call("builds", { method: "POST", body: JSON.stringify({ name: "x", mode: "prop", value: 5, state: {} }) });
[401, 403].includes(res.r.status) || /row-level security|permission denied/.test(res.body) ? ok("signed-out visitors cannot create builds") : no(`anonymous insert was not refused (HTTP ${res.r.status})`, "row-level security is off: re-run supabase/setup.sql");
res = await call("builds?select=id,user_id");
res.r.ok && JSON.parse(res.body).length === 0 ? ok("signed-out visitors see no private builds") : no("anonymous can read builds", "row-level security problem: re-run supabase/setup.sql");
res = await call("profiles?select=id");
// Either refused outright, or row-level security returns no rows. Both mean nothing leaks.
const hidden = (x) => [401, 403].includes(x.r.status) || (x.r.ok && x.body.trim() === "[]");
hidden(res) ? ok("profiles are not public") : no(`profiles readable anonymously (HTTP ${res.r.status})`, "re-run supabase/setup.sql");
res = await call("motors", { method: "POST", body: JSON.stringify({ name: "x", source_url: "https://x.y" }) });
[401, 403].includes(res.r.status) || /row-level security|permission denied/.test(res.body) ? ok("signed-out visitors cannot edit the motor library") : no("anonymous can write motors");

// Auth settings
const a = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } }).then((r) => r.json()).catch(() => null);
if (a) {
  ok(`email sign-in ${a.external?.email ? "on" : "OFF"}${a.mailer_autoconfirm ? " (no email confirmation)" : " (email confirmation required)"}`);
  console.log(`  info  Google sign-in is ${a.external?.google ? "on: set NEXT_PUBLIC_GOOGLE_AUTH=1" : "off (fine if you want email only)"}`);
}
console.log(bad ? `\n${bad} problem(s). Fix the lines marked FAIL, then run again.` : "\nAll good. Run npm run dev, sign up at /login, then save a build.");
process.exit(bad ? 1 : 0);
