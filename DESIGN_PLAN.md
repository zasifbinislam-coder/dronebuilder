# Drone build website: design plan

Audience: Zasif (owner). Goal: turn the calculator into a website that does not look AI-made.

## 1. The problem with the current page
It is a form on top, tables below. Every AI-made tool looks like this: dark panel, serif headline, red tab, grid of dropdowns, rows of key/value. Nothing on it is about drones. The plan below removes that.

## 2. Three directions (pick one tomorrow)

### A. "Teardown" (recommended)
The picture is a **technical drawing of the drone itself**, drawn live in SVG. Enter 5" and a 5" quad appears with real proportions. Enter 32" and it grows into an agricultural hexa, with a hand or a banana beside it for scale. Parts are labelled with leader lines, like a manufacturer's exploded diagram. Clicking a part (motor, battery, ESC, FC, prop) is how you edit it. The drawing is both the input and the output.
- Why it is unique: the page is shaped by the subject. No other calculator draws the drone you are designing.
- Risk: the SVG drone takes the most work (parametric arms for 4/6/8 motors, scale from 31 mm to 40").

### B. "Parts bin"
Every component is a physical **spec sticker / parts-bag label** (like the bags an FPV shop ships). The build is a table of bags on a workbench: motor bag, ESC bag, battery bag. You swap bags to change the build.
- Why: familiar to builders, warm, easy to build.
- Risk: less striking, closer to a normal card grid.

### C. "Flight log"
Looks like Betaflight Blackbox / OSD: big mono numerals, graph traces. The build is shown as telemetry (hover throttle trace, current, voltage sag).
- Why: pure drone culture.
- Risk: dark + mono + neon is the most common "hacker AI" look. Avoid.

**Recommendation: A**, borrowing the sticker labels from B for the small data tags.

## 3. Website structure (Direction A)
1. **Home / Builder (one long scroll page)**
   - Hero: the drawing fills the first screen. One input under it: a ruler-style slider from 31 mm to 40" (log scale, ticks at 2", 3", 5", 7", 10", 15", 32"). Type a number too.
   - "I know my" chips next to it: Prop / Frame / Motor KV / ESC / Weight / Cells. Pick one, give a value, the rest is suggested.
   - Scroll sections in build order: **Frame -> Motors -> Power -> Brain (FC + firmware) -> Tune (CLI + PIDs)**. The drawing stays sticky on the left on desktop and highlights the part you are reading about.
2. **Presets**: 6 real-world builds as drawings (65 mm whoop, 5" freestyle, 7" long range, 10" camera, 15" mapping, 32" agri). Click opens the builder pre-filled.
3. **Motor library**: the thrust-test database as a searchable table, with a thrust curve for each motor. Users can pick a real motor and the calculator uses its numbers.
4. **How it works**: the formulas, the sources, what is estimated and what is measured. This is what makes people trust it.
5. **Compare**: two builds side by side (e.g. 4S vs 6S) with differences highlighted.
6. Share a build by link (URL hash), export parts list and CLI.

## 4. Interaction details
- Values the user gave have a **pin** icon and a solid yellow tag; suggested values are plain and show a small "why" on hover (the formula in one line).
- Change cells -> the battery in the drawing re-stacks, the wire thickens, numbers tick. Motion is short and only on change.
- Warnings are drawn on the part: a red leader line to the motor when tip speed is too high.
- Undo / reset, and the last build is remembered.
- Mobile: the drawing sits at the top (smaller), sections stack, the ruler is a thumb-sized slider.

## 5. Visual system
- **Ground**: off-white drafting paper (#efeee9) with a faint 8 px grid. Dark mode: charcoal (#17181a), same grid.
- **Ink**: near-black line work at 1.5 px, consistent stroke, no gradients on the drawing.
- **One accent**: signal yellow (#ffd400) only on the part being edited and on "you set this". Red only for warnings. Nothing else is coloured.
- **Type**: Hanken Grotesk (headings, 600) + a tabular-figure grotesk for numbers (set `font-variant-numeric: tabular-nums`). No serif, no monospace eyebrows.
- **Details that make it feel designed**: dimension lines with arrowheads (wheelbase, prop diameter) drawn on the SVG; title block in the corner like an engineering drawing (build name, scale, revision, date); numbered callouts; scale bar.
- **Voice**: plain labels ("Motor", "Battery"), no slogans, no "AI-powered".

## 6. What to avoid so it does not look AI-made
Hero gradient, glassmorphism, purple/blue neon, emoji icons, three equal feature cards, "Give one number. Get the whole drone." style slogans, identical rounded cards everywhere, centred everything.

## 7. Build plan
| Step | What | Notes |
|---|---|---|
| 1 | Parametric SVG drone (4/6/8 arms, prop size, battery, FC, ESC) | The risky part, do first and show it |
| 2 | Move engine out of the page into `lib/engine.ts` (already isolated) | Add tests |
| 3 | Builder page with sticky drawing + scroll sections | Reuse current compute() |
| 4 | Ruler input + "I know my" chips + pins | |
| 5 | Presets, motor library, how it works | Library uses the existing database |
| 6 | Supabase auth, My builds, share links, Compare, export | RLS tested with two users |
| 7 | Mobile pass, dark mode, accessibility | |

Publishing: Next.js project on Vercel, data in Supabase (section 9). The HTML prototype is used only to preview the design.

## 8. Decisions made by Zasif
1. **All three directions (A + B + C), combined.** How they split the work (so the page does not become a mix of three looks):
   - **A Teardown** is the frame of the whole site: the drawing, the paper ground, the dimension lines.
   - **B Parts bin** is every piece of data: each part's numbers sit on a small spec sticker/label attached to the part by a leader line.
   - **C Flight log** is used once, in the Tune section only: a light-theme telemetry trace (hover throttle, current, voltage sag over a simulated hover) and the CLI block. No dark neon, no monospace everywhere.
2. Name: not decided yet. Use a placeholder in the title block; decide before publishing.
3. Language: English only.
4. Login and saving builds: **wanted.** See section 9 for what is possible.

## 9. Login and saving (Supabase + Vercel)
Zasif will publish on **Supabase (backend) and Vercel (hosting)**, so the prototype's limits do not apply and real accounts are possible. The prototype stays only as a place to look at the design.

**Accounts (Supabase Auth)**
- Email + password, plus Google sign-in. Password reset and email confirmation come with Supabase.
- Signed-out visitors can use everything. Saving asks them to sign in; their unsaved build is kept in the browser and attached to the account after sign-in.

**Database (Postgres, with row-level security)**
| Table | Columns | Rule |
|---|---|---|
| `profiles` | id (= auth user id), display_name, created_at | user reads/updates own row |
| `builds` | id, user_id, name, mode, value, state (jsonb: cells, KV, role, pins, firmware), is_public, slug, created_at, updated_at | owner full access; anyone can read rows where is_public = true |
| `motors` | id, name, stator, kv, weight_g, source_url | public read, admin write |
| `motor_tests` | id, motor_id, prop, cells, max_thrust_g, max_a, thrust50_g, a50, source_url | public read, admin write |

Features this gives: My builds (rename, duplicate, delete), public share link per build (`/b/<slug>`), Compare two saved builds, motor library from the table (replaces the hard-coded list).

**Hosting and code**
- Vercel, with a custom domain once the name is chosen.
- Recommended stack: **Next.js (App Router) + TypeScript, plain CSS (no Tailwind, so the design does not drift into the default look), supabase-js.** Reason: presets, motor pages and shared builds are separate pages that should be indexable by Google; Next.js renders them on the server.
- The calculator engine (`compute()` and the firmware generators) is plain JavaScript with no DOM access. It moves into `lib/engine.ts` unchanged and is unit-tested.
- Environment variables (Supabase URL and anon key) live in Vercel settings. The service-role key is never sent to the browser.

**Security notes (do these from day one)**
- Row-level security on every table, tested with two different users.
- Saved `state` is untrusted input: validate with a schema (zod) before using it, escape when rendering names.
- Rate-limit save and share endpoints; cap builds per user (e.g. 100).

## 10. Still open
- Site name.
- Google sign-in, email only, or both?
- Should public shared builds show the author name, or stay anonymous?
