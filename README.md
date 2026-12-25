# Drone builder

Enter one size, get a whole drone build. Next.js (App Router) + TypeScript, plain CSS, Supabase for accounts.
`teardown.html` is the step 1 drawing prototype.

## Run
    npm install
    npm run dev          # http://localhost:3000, works without Supabase (saving is disabled)
    npm test             # engine, share links, export, and row-level security (real Postgres via PGlite)
    npm run typecheck && npm run build

## Layout
- `lib/engine.ts`    calculator, pure functions
- `lib/motors.ts`    published motor test rows (until they live in Supabase)
- `lib/drawing.ts`   parametric SVG drone
- `lib/share.ts`     build <-> link, validates untrusted input with zod
- `lib/check.ts`, `lib/suggest.ts`  compatibility checks and "better combination" search (pure, tested)
- `lib/motorsLive.ts`, `components/useMotors.ts`  motor data from the database, bundled copy as fallback
- `lib/builds.ts`    saved builds (Supabase)
- `supabase/migrations/0001_init.sql`  tables, row-level security, build cap
- `tests/rls.test.ts` two users, anonymous visitor, admin

## Set up Supabase and Vercel
1. supabase.com -> New project (any region near you, e.g. Singapore). Save the database password somewhere safe.
2. SQL Editor -> New query -> paste all of `supabase/setup.sql` -> Run. (Regenerate it with `npm run db:bundle` after changing a migration.)
3. Project Settings -> API: copy the Project URL and the `anon` public key into `.env.local` (copy of `.env.example`).
4. `npm run check:supabase` must print "All good".
5. Authentication -> URL Configuration: Site URL = your Vercel URL; add `http://localhost:3000` and your Vercel URL to Redirect URLs.
6. Optional Google sign-in: Authentication -> Providers -> Google, then set `NEXT_PUBLIC_GOOGLE_AUTH=1`.
7. Admin (edit motor library): Authentication -> Users -> your user -> edit raw app metadata -> `{"role":"admin"}`.
8. Vercel: import the repo, add the same env vars, deploy.

## Price lookup
`/api/prices` searches shops from `SHOPS` in `lib/prices.ts`: RCShop BD (WooCommerce, BDT), RaceDayQuads and Rotor Riot (Shopify, USD).
Add a shop only if its `robots.txt` allows it and it has a public product API (Shopify `search/suggest.json` or WooCommerce `wp-json/wc/store/v1/products`).
BDTronics and DroneFly BD were checked and left out: their robots.txt disallows `/search`. electronics.com.bd has a generic-electronics search that returns off-topic results.

## Data sources
- **Shop catalog** (`data/catalog.json`, Supabase `catalog` table): product titles, prices, stock and links copied from the public product lists of six shops (RCDrone, Unmanned Tech, Hobbywing Direct, RaceDayQuads, Rotor Riot, IR-LOCK). Prices change; the shop link is the truth. Only shops whose `robots.txt` allows it are read.
- **Motor specifications** (`data/motor-specs.json`): [marc-frank/motor-database](https://github.com/marc-frank/motor-database), MIT licence, Copyright (c) 2024 Marc Frank. These are the numbers each maker publishes, not independent measurements.
- **Propeller coefficients** (`data/prop-static.json`, `data/prop-coeffs.json`): derived from the UIUC Propeller Database (static thrust and power coefficients, median of the points at or above half the top RPM). Only derived numbers are stored, not the original files. Please cite: J.B. Brandt, R.W. Deters, G.K. Ananda, O.D. Dantsker, M.S. Selig, *UIUC Propeller Database, Vols 1-4*, University of Illinois at Urbana-Champaign. https://m-selig.ae.illinois.edu/props/propDB.html
- **Exchange rate:** open.er-api.com, refreshed every 12 hours.
- **Import duty and VAT** in the landed-cost estimate are editable inputs. The 14% duty is a placeholder, not a verified tariff rate; VAT is 15%.
- **Motor thrust tests** (`lib/motors.ts`): 26 rows published by the makers or testers, each with its source.
- The physics cross-check of full-throttle thrust is checked against 6 published tests of 5 inch props only, and is shown for props up to 5.5 inch.

## Not done yet
Site name, Google-or-email decision, whether shared builds show the author (currently anonymous), motor library read from Supabase (still the file), telemetry trace in the Tune section, rate limiting of save/share (Supabase project-level limits only; the per-user cap of 100 builds is enforced in the database).

## Parts catalog (Supabase + auto-update)
~20,000 drone parts from shops that publish their product list; prices stored in USD, shown in BDT.
1. Supabase SQL editor: run `supabase/migrations/0005_catalog.sql` (or the whole regenerated `supabase/setup.sql` on a new project).
2. `npm run catalog:secret` – writes `CATALOG_SYNC_SECRET` to `.env.local` and prints one SQL line (the hash only); run that line in the SQL editor.
3. `npm run catalog:sync` – first fill from `data/catalog.json`.
4. Auto-update on Vercel: set `CATALOG_SYNC_SECRET` and `CRON_SECRET` as environment variables. `vercel.json` refreshes one shop per cron call (daily for four shops, Mon/Thu for the two big ones). The big shops need up to ~1 minute per call (Vercel Hobby allows 60 s, Pro 300 s).
Locally: `npm run catalog:update` fetches every shop and pushes it. Until step 1–3 are done the app uses the copy in `data/catalog.json`.
The sync secret can only write the catalog table; it is not the service-role key.
