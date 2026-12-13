# FarmHelper — Project Context & Session Handoff

> **Purpose:** This is the fast-load context file for FarmHelper. Read this first when starting a new session, switching AI provider/model, handing the repo to a teammate, or returning after a break. It records what the project is, how it is wired, what currently works, what is in progress, and what to do next.
>
> **Companion document:** `docs/doc.md` is the full living SRS (requirements, architecture, algorithms, project plan, risks, open decisions). This `context.md` is the short operational map; the SRS is the detailed specification.
>
> ## Update rule (must follow)
>
> 1. **Keep this file current.** After any change that affects project state — code, schema, data, commands, environment, decisions, blockers, or next steps — update the relevant section here in the same session.
> 2. **Always update the Session Handoff block and the Context Update Log** at the end of a work session.
> 3. **Record decisions, not just actions.** If a choice is made (e.g., booking model, distance filter), add it to the Decision Log here and, if it changes requirements, in `doc.md` §12.
> 4. **Do not store secrets.** Reference environment variable names only.
> 5. **Keep it short enough to skim.** Move deep detail to `doc.md`; keep pointers here.
>
> Any AI agent or developer working in this repo is expected to follow this rule. `AGENTS.md` points here.

---

## 1. Quick facts

| Field | Value |
|---|---|
| Project | FarmHelper / FarmMatch |
| What it is | Mobile platform to find, compare, and (planned) book nearby tractor, sprayer, and seed providers |
| Primary demo area | Rangpur, Bangladesh (~18 km × 18 km grid around 25.7439 N, 89.2752 E) |
| App | Expo SDK ~54 + React Native 0.81 + Expo Router ~6, TypeScript/JavaScript |
| Map | MapLibre React Native + OpenFreeMap Liberty (no API key; requires a dev build) |
| Backend | Supabase: Postgres + PostGIS + pgRouting |
| Local backend (proposed) | Supabase CLI stack in Docker: Postgres/PostGIS/pgRouting + PostgREST + Studio |
| Fallback backend | `json-server` serving `db.geo.json` + client-side Haversine ranking |
| Current stage | **R0.2 + R0.3a verified; location picker verified; Phase 0 closed (13 Dec): sign-up completes without email confirmation, publishing grants the provider role, sheet errors are inline, bookings record their distance source.** |
| Git branch (last checked) | `feat/signup-role-onboarding` (Phase 0, unpushed tip `d56bf02`); `master` = R0.2 + R0.3a + location picker |
| Last context update | 2026-12-13 |

---

## 2. Session Handoff (update at end of every session)

### Current snapshot

| Item | Value |
|---|---|
| Date | 2026-12-13 |
| Branch | `feat/signup-role-onboarding` (off `master`, which now includes the location picker) |
| Current focus | Phase 0 closed: demo sign-up, provider role on publish, visible sheet errors, persisted booking distance kind |
| Code changes this session | Sign-up slice (`app/auth.tsx`, `services/auth.ts`, `contexts/auth.tsx`), migration 008 (provider owner role trigger), `components/inline-notice.tsx` + `utils/sheetFeedback.ts` wired into `components/land-form-modal.tsx` and `components/booking-form-modal.tsx`, `distanceLabel()`/`normalizeDistanceKind()` in `utils/bookingStatus.ts`, `distance_kind` through `services/bookings.ts` and `features/map/map-screen.tsx`, `app/bookings.tsx`, migration 009, two new test files, audit doc |
| Verification | `tsc` clean; ESLint 0 errors; **36/36 tests**. **Emulator:** sign-up finishes with no email card and lands on `/provider/become`; publishing “Phase Zero Machinery” auto-granted `['farmer','provider_owner']` with no client write; empty-name “Save land” shows a red in-sheet banner that clears on typing; a request sent through the authenticated role stores `distance_kind = 'road'` and renders “3.9 km by road” after a cold restart. Regression pass: map/search, provider sheet with hidden phone, lands, offers, location picker, provider inbox. Test rows and users deleted afterwards. |
| Known blocker | None for the demo. Residual: no password-reset deep link (P2), road-radius post-filter (G-05). |
| Pushed | `master` → `428ea6e`; `feat/signup-role-onboarding` → `f6d54a5` (auth), `8e2eecf` (report), `605c6ce` (Phase 0 UI/distance), `d56bf02` (insert grant) |
| Next recommended action | Merge `feat/signup-role-onboarding` into `master` and tag; then R0.3b: job tracking (migration 010) or a booking thread with counter-offer. |
| Report for supervisors | `docs/report/` (Overleaf-ready `main.tex` + 15 emulator screenshots + README). Updated after Phase 0: both P1 rows and the two P2 rows removed, figure 05 replaced with the “by road” capture. |

### Next session scope (locked 2026-12-08)

Target: the main Android machine, one day. Full instructions live in
`docs/next-session.md`.

| Tier | Scope |
|---|---|
| **Must** | Provider profile fields + `published` + generated id + owner RLS; public read hides drafts; one-screen “Become a provider” form (business + hub + one offer + publish); workspace **Inbox · Offers · Profile**; availability toggle; new provider appears in farmer matches; unit tests; docs |
| **Stretch** | Draft/resume (the draft row is created first anyway); thin job tracking (accept → job → complete → farmer confirm) |
| **Not now** | Multi-step wizard, equipment, chat/push, ratings, document verification, counter-offer, FR-18 |

Key design decisions locked: single hub on `providers` (reuse `lat/lng`),
`unverified (demo)` badge, all three services, one offer per service (existing PK).

### Work in progress

- [x] Create SRS-style project document.
- [x] Create this context/handoff document.
- [x] Add a documentation-maintenance rule to `AGENTS.md`.
- [x] Document the local-development strategy (this file §9.1).
- [x] Replace the template Home with the tile-first service launcher.
- [x] Add the service-filtered map, service marker icons and best-match highlight.
- [x] Add the app-wide light/dark theme toggle (Home + Map).
- [x] Create `docs/progress.md` as the progress tracker.
- [x] Marker tap / result tap → provider detail sheet (FR-03.7).
- [x] Toast feedback for success, no results, degraded mode and errors.
- [x] Skeleton loading for the map route, provider card and match results; button-only spinner.
- [x] Fix the MapLibre `React.Fragment` crash inside `GeoJSONSource`.
- [x] Seed catalogue page + in-map seed picker (8 varieties).
- [x] Per-variety seed prices in `db.geo.json`, the generator, the schema and the Supabase seed script.
- [x] Variety-aware ranking and provider detail prices.
- [x] Add versioned Supabase migrations (core, routing, profiles, lands, bookings).
- [x] Fix pgRouting one-way handling (`directed := true`, real `reverse_cost`).
- [x] Add email + password auth with persisted session (AsyncStorage).
- [x] Add saved lands MVP: point + typed area + unit conversion (acre/decimal/bigha/hectare).
- [x] Save a land from the map, reuse it, edit/archive it from My lands.
- [x] Booking request from a provider card with a price snapshot.
- [x] Farmer bookings screen: statuses, cancel, contact after acceptance.
- [x] Provider inbox: accept/decline requests with RLS ownership.
- [x] Add unit + booking-status tests (`npm test`, 17 passing).
- [x] Add demo account + auth check scripts and the demo runbook.
- [x] Prepare the 8 Dec handoff: `docs/next-session.md`, `supabase/setup-demo.sql`, `npm run db:bundle`.
- [x] Apply the migrations + seed on a live project (done 2026-12-10; `setup-demo.sql` applied, 100 providers / 210 offers confirmed).
- [x] Merge R0.2 into `master` and tag `r0.2-demo` (2026-12-10, fast-forward, pushed).
- [x] User verification of the demo slice on the Android machine — demo login and saved-land flow confirmed working (2026-12-10).
- [x] Road mode available — the graph was already uploaded to the live project (33,220 vertices / 34,159 edges); no local rebuild needed.
- [ ] Re-run `npm run check-roads` against the live project to record the one-way + road ≥ straight-line assertions.
- [x] Persist the theme choice on native (AsyncStorage).
- [x] Sign-up UX for both roles: Farmer/Provider choice, confirmation state + resend, forgot password, friendly errors (verified 2026-12-13)
- [x] Disable email confirmation in the Supabase dashboard for the demo (done 2026-12-13; `mailer_autoconfirm: true` verified)
- [x] Apply migration 008 so publishing grants `provider_owner` automatically (verified: new account published and gained `['farmer','provider_owner']`)
- [x] Sheet errors visible inside the sheet (`components/inline-notice.tsx`, `utils/sheetFeedback.ts`)
- [x] Persist `bookings.distance_kind` + show “by road” on the farmer card (migration 009)
- [x] Fix the follow-on grant: migration 006 granted INSERT on a column list, so `distance_kind` needed its own `grant insert (...)` (commit `d56bf02`)
- [ ] Optional follow-ups: remember the last location (AsyncStorage), reverse geocode the address, draggable pin instead of the crosshair
- [x] Apply migration 007 to the live DB and run the provider publish/offers/availability flow on the emulator
- [x] Farmer-side check: the new provider’s sheet shows description, address, experience and “Unverified (demo)”; a booking request was created with the provider UUID and then deleted (test row)
- [ ] Optional: provider-side inbox screenshot for the app-created provider (query path already covered by `Provider_0`).
- [ ] Full booking lifecycle: counter-offer, expiry job, chat, job tracking.
- [ ] Team review of `docs/doc.md`.
- [ ] Rebaseline the schedule in `doc.md` §9.2.
- [ ] Scaffold local Supabase CLI stack (needs Docker) and verify pgRouting end-to-end.
- [ ] Clear the remaining technical debt in §10.

### If you are a new session/provider, do this first

1. Read this file fully.
2. Read `docs/doc.md` §2 (current state), §6 (algorithms), §8 (architecture), §12 (open decisions).
3. Read `docs/demo-runbook.md` if the task is running or verifying the demo.
4. Run `git status` and `git log --oneline -5` to see what changed since this snapshot.
5. Check `docs/context.md` §10 for known issues before editing.
6. Follow `AGENTS.md` (Expo SDK 54 versioned docs) before writing app code.

---

## 3. What the product does (one paragraph)

A farmer opens the Home screen and taps a service tile (tractor, sprayer, or seed); the map then opens already filtered to that service. The farmer enters quantity (acres or kg), a maximum distance, a budget, and a travel rate. The app finds nearby available providers, computes a total cost (service + travel), filters out anything over budget or too far, and ranks the rest with a weighted score. The best provider and the full ranked list are shown on the map, with a real road route when the pgRouting graph is available. If the road graph or Supabase is unavailable, the app degrades to Haversine distance and finally to local JSON data instead of failing.

---

## 4. Stack and environment

| Layer | Technology | Notes |
|---|---|---|
| Mobile app | Expo ~54, React Native 0.81, React 19 | `app/` uses file-based routing |
| Language | TypeScript (app shell) + JavaScript (services/utils/scripts) | `tsconfig.json`, `eslint.config.js` |
| Map | `@maplibre/maplibre-react-native` 11.5 | **Not available in Expo Go**; use `npm run android` |
| Map style | OpenFreeMap `liberty` (light) / `dark` (dark mode) | Selected in `features/map/map-screen.tsx` from the app theme |
| Theme | `contexts/app-theme.tsx` + `constants/app-theme.ts` | Manual light/dark toggle; persisted on native (AsyncStorage) and web |
| Backend | Supabase (`@supabase/supabase-js`) | Postgres + PostGIS + pgRouting |
| Local backend | `json-server` on port 3000 | Serves `db.geo.json`; URL hardcoded in `services/api.js` |
| HTTP | `axios` | 5 s timeout for json-server |
| Data scripts | Node.js | `scripts/*.js` |
| OSM parsing | Overpass API / Geofabrik PBF + `osm-pbf-parser` | Road graph build |
| Native target | Android package `com.sadikuzzamantarek.FarmerHelper` | New Architecture enabled |
| Secondary targets | iOS, web | Not the primary evaluation target |

### Environment variables

| Variable | Used by | Notes |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | App + scripts | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | App | Public key; RLS must protect data |
| `SUPABASE_SERVICE_ROLE_KEY` | `seed-supabase.js`, `upload-roads.js`, `check-roads.js` | **Scripts only**; never bundle into the app |

`.env` is git-ignored. `.env.example` is the template. Never commit real keys or paste them into docs.

---

## 5. Repository map — where to look for what

```
FarmerHelper/
├── app/                          # Expo Router screens
│   ├── (tabs)/_layout.tsx        # Tab bar: Home · Find · Simulator (Explore hidden)
│   ├── (tabs)/index.tsx          # Tile-first farmer Home (service launcher)
│   ├── (tabs)/explore.tsx        # Expo template screen — hidden from the tab bar
│   ├── (tabs)/map.tsx            # Lazy map route + "development build required" fallback
│   ├── (tabs)/simulate.jsx       # Form simulator with timings (prototype, old light UI)
│   ├── _layout.tsx               # Root stack + app theme provider + safe area
│   ├── seeds.tsx                 # Seed catalogue page (variety picker)
│   ├── auth.tsx                  # Email/password sign in + sign up
│   ├── lands.tsx                 # Saved lands (list/edit/archive/use)
│   ├── bookings.tsx              # Farmer booking requests
│   ├── provider/                 # Provider workspace (R0.3a)
│   │   ├── _layout.tsx           # Stack for the provider routes
│   │   ├── index.tsx             # Inbox + workspace chips + draft banner
│   │   ├── become.tsx            # One-screen profile + offer + publish
│   │   ├── profile.tsx           # Edit business profile
│   │   └── offers.tsx            # Offers + availability toggles
│   └── modal.tsx                 # Template modal
├── components/                   # UI primitives
│   ├── service-tile.tsx          # Home service tile (icon + label + unit)
│   ├── theme-toggle.tsx          # One-tap light/dark switch
│   ├── skeleton.tsx              # Pulsing placeholder blocks
│   ├── location-picker.tsx       # GPS / map / manual picker (one shared sheet)
│   ├── location-map.tsx          # Lazy-loaded MapLibre map for the picker
│   ├── location-card.tsx         # Provider hub row (open the picker)
│   ├── form-field.tsx            # Theme-aware label + input (provider forms)
│   └── ...                       # Expo template primitives
├── constants/
│   ├── services.ts               # Service catalogue driving Home tiles + map filter
│   ├── seeds.ts                  # Seed varieties + demo price ranges
│   ├── app-theme.ts              # FarmHelper light/dark palettes + withAlpha()
│   ├── map-styles.ts             # OpenFreeMap light/dark style URLs
│   └── theme.ts                  # Expo template colours/fonts
├── contexts/
│   ├── app-theme.tsx             # ThemeProvider + useAppTheme()
│   ├── toast.tsx                 # ToastProvider + useToast()
│   └── auth.tsx                  # session, profile, provider link
├── features/
│   └── map/
│       ├── map-screen.tsx        # MapLibre + matching + provider details
│       └── provider-details.tsx  # Provider sheet: services, prices, contact
├── hooks/                        # Color scheme/theme hooks
├── services/
│   ├── api.js                    # json-server client — HARDCODED LAN IP
│   ├── geoClient.js              # Chooses Supabase vs json-server; fallback ladder
│   ├── supabase.js               # RPC wrappers + 8 s timeout + session storage
│   ├── auth.ts                   # email/password auth + profile
│   ├── lands.ts                  # saved-lands CRUD
│   ├── bookings.ts               # booking requests + contact RPC
│   ├── provider.ts               # provider self-serve (draft/offers/publish)
│   └── location.ts               # GPS wrapper (permission, timeout, accuracy)
├── utils/
│   ├── geoEngine.js              # Haversine + ranking (current engine)
│   ├── geoBounds.ts              # demo-area bounds, lat/lng parsing + formatting
│   ├── providerValidation.ts     # provider form rules (unit tested)
│   └── farmMatchEngine.js        # Legacy synthetic-grid Dijkstra (reference only)
├── supabase/
│   ├── schema.sql                # (history) providers, provider_services, nearby_providers RPC
│   ├── routing-schema.sql        # (history) pgRouting tables/functions
│   ├── migrations/               # SOURCE OF TRUTH: 7 versioned migrations
│   ├── road-data.json            # Generated graph (git-ignored)
│   └── road-data.sql             # Generated SQL (git-ignored)
├── scripts/
│   ├── generate-geo-data.js      # db.json → db.geo.json + providers.geojson
│   ├── lib/seed-varieties.js     # Deterministic per-variety seed prices
│   ├── add-seed-varieties.js     # Adds varieties to db.geo.json (idempotent)
│   ├── build-roads.js            # OSM → road graph JSON/SQL/GeoJSON
│   ├── upload-roads.js           # road-data.json → Supabase (batched)
│   ├── check-roads.js            # Live pgRouting sanity checks
│   ├── seed-supabase.js          # db.geo.json → providers/provider_services
│   ├── create-demo-accounts.js   # demo farmer/provider logins + provider link
│   ├── check-auth.js             # terminal auth + RLS smoke test
│   ├── build-schema-bundle.js    # migrations → supabase/setup-demo.sql
│   ├── preview-match.js          # CLI ranking scenarios
│   ├── build-preview.js          # Static Leaflet preview
│   └── .cache/                   # OSM PBF cache (git-ignored)
├── preview/                      # Leaflet preview (index.html, roads.geojson)
├── tests/                        # node --test unit tests (units, booking status)
├── db.geo.json                   # 100 synthetic providers with real coordinates + services
├── db.json                       # Legacy synthetic graph/providers/farmers
├── providers.geojson             # Provider points for map visualisation
├── docs/
│   ├── brainstorm.md             # Early notes (nearly empty)
│   ├── doc.md                    # Full SRS + working plan
│   ├── progress.md               # Work log + feature progress + next actions
│   ├── audit-2026-12-13.md       # State audit: works/partial/missing + free-tier plan
│   └── context.md                # This file
├── package.json                  # Scripts and dependencies
├── app.json                      # Expo config
├── AGENTS.md                     # Agent instructions (Expo docs + context rule)
└── CLAUDE.md                     # Points to AGENTS.md
```

**Added 2026-12-07 (R0.2 demo slice):**

- `app/auth.tsx`, `app/lands.tsx`, `app/bookings.tsx`, `app/provider.tsx`
- `contexts/auth.tsx`
- `services/auth.ts`, `services/lands.ts`, `services/bookings.ts`
- `components/land-form-modal.tsx`, `components/booking-form-modal.tsx`
- `utils/units.ts`, `utils/bookingStatus.ts`
- `supabase/migrations/` — the source of truth for the schema
- `tests/` — `node --test` unit tests
- `scripts/create-demo-accounts.js`, `scripts/check-auth.js`
- `docs/demo-runbook.md`, `docs/next-session.md`
- `docs/report/` — supervisor report (Overleaf-ready LaTeX + screenshots)
- `supabase/setup-demo.sql` (generated, one-paste setup)
- `scripts/build-schema-bundle.js` (`npm run db:bundle`)

### Task → file quick lookup

| I need to… | Look at |
|---|---|
| Change the map UI or matching form | `features/map/map-screen.tsx` (+ `app/(tabs)/map.tsx` loader) |
| Change the Home service tiles | `constants/services.ts` + `app/(tabs)/index.tsx` |
| Add a new service (harvester, labour, …) | `constants/services.ts` (and the `service_type` check in `supabase/migrations/…core_schema.sql`) |
| Add/change a seed variety or demo range | `constants/seeds.ts` + `scripts/lib/seed-varieties.js` |
| Change seed pricing rules | `scripts/lib/seed-varieties.js`, then `npm run add-seed-varieties` + `npm run seed-supabase` |
| Change the seed catalogue page | `app/seeds.tsx` |
| Change the in-map seed picker | `features/map/map-screen.tsx` |
| Change the map's service filter or marker icons | `features/map/map-screen.tsx` + `constants/services.ts` |
| Change the provider detail sheet | `features/map/provider-details.tsx` |
| Change toasts / success / error messages | `contexts/toast.tsx` + the screen that calls `showToast()` |
| Change loading placeholders | `components/skeleton.tsx` + the screen using it |
| Change the Expo Go / web map fallback | `app/(tabs)/map.tsx` |
| Change light/dark colours or the toggle | `constants/app-theme.ts` + `contexts/app-theme.tsx` |
| Record progress / next actions | `docs/progress.md` |
| Change scenario simulator UI | `app/(tabs)/simulate.jsx` |
| Change how a backend is chosen / fallback | `services/geoClient.js` |
| Sign in / sign up / session | `contexts/auth.tsx`, `services/auth.ts`, `app/auth.tsx` |
| Save / edit / reuse a land | `app/lands.tsx`, `components/land-form-modal.tsx`, `services/lands.ts` |
| Change the land area units | `utils/units.ts` (+ `tests/units.test.mjs`) |
| Send / cancel a booking request | `components/booking-form-modal.tsx`, `services/bookings.ts` |
| Change booking status rules | `utils/bookingStatus.ts` (+ its test) |
| Provider inbox / accept / decline | `app/provider.tsx` |
| Change DB schema (new table, RLS) | `supabase/migrations/` (never edit applied files; add a new one) |
| Create demo logins / link a provider | `scripts/create-demo-accounts.js` |
| Verify auth/RLS from the terminal | `scripts/check-auth.js` |
| Run the Monday demo | `docs/demo-runbook.md` |
| Execute the next session step by step | `docs/next-session.md` |
| Set up a fresh database in one paste | `npm run db:bundle` → `supabase/setup-demo.sql` |
| Change a Supabase RPC call | `services/supabase.js` |
| Change distance or score math | `utils/geoEngine.js` |
| Change DB tables or Haversine RPC | `supabase/migrations/` (new file) |
| Change road routing RPCs | `supabase/migrations/…routing_schema.sql` |
| Change provider data | `db.geo.json` + `scripts/seed-supabase.js` |
| Rebuild the road graph | `scripts/build-roads.js` → `scripts/upload-roads.js` |
| Test the graph | `scripts/check-roads.js` |
| Test ranking without the app | `scripts/preview-match.js` |
| Change the tab bar | `app/(tabs)/_layout.tsx` |
| Understand requirements or plan | `docs/doc.md` |
| Switch session/provider | This file |

---

## 6. Architecture and data flow

```
Expo app (Home → Map / Simulator)
   │
   ├── services/geoClient.js  ── decides road / Haversine / json-server
   │       ├── services/supabase.js ── RPCs → Supabase (PostGIS + pgRouting)
   │       └── services/api.js      ── REST  → json-server (db.geo.json)
   │
   └── utils/geoEngine.js  ── Haversine + cost/score ranking (client fallback)
```

### Match request lifecycle

1. User taps **Find best provider** on the map or simulator.
2. `runGeoMatch(req, providers)` asks `getDistanceKind()` which backend to use (cached after first probe).
3. **Road mode:** `nearby_providers_road` runs one many-to-one `pgr_dijkstra`; if it fails/times out, retry `nearby_providers` (Haversine).
4. **Haversine mode:** `nearby_providers` uses `ST_DistanceSphere`.
5. **json-server mode:** local `findBestProvider` ranks `db.geo.json` providers.
6. `rankCandidateRows` applies availability, budget, score; returns best + ranked list + `distance_kind`.
7. If road mode and a best provider exists, `road_path` fetches the polyline; otherwise the map draws a dashed straight line.

### Dependency graph

- `app/(tabs)/index.tsx` → service tiles → `router.push('/map?service=…')`.
- `app/(tabs)/map.tsx` (lazy loader) → `features/map/map-screen.tsx` → `services/geoClient` → `services/supabase` / `services/api` → `utils/geoEngine`.
- `app/(tabs)/simulate.jsx` → `services/geoClient`.
- `contexts/app-theme.tsx` → `constants/app-theme.ts`; used by Home, Map and the tab bar.
- Supabase RPCs → `providers`, `provider_services`, `road_vertices`, `road_edges`.

---

## 7. Data model and RPC contracts

### Tables

| Table | Key columns | Purpose |
|---|---|---|
| `providers` | `id`, `name`, `lat`, `lng`, generated `geog`, `owner_id`, `published`, `description`, `address`, `languages`, `years_experience`, `service_radius_km` | Provider directory; GiST-indexed geography; owner + publish state for self-serve |
| `provider_services` | `provider_id`, `service_type`, `price`, `available`, `seed_varieties jsonb`, `min_charge`, `notes` | One row per offer; PK `(provider_id, service_type)`; seed offers carry per-variety prices |
| `road_vertices` | `id`, `lon`, `lat`, generated `geom` | OSM graph nodes |
| `road_edges` | `id`, `source`, `target`, `cost`, `reverse_cost`, `geom` | OSM segments; `cost` in km; `-1` reverse = one-way |
| `user_profiles` | `id uuid = auth.users.id`, `name`, `phone`, `language`, `roles text[]` | Profile + roles; users may edit name/phone/language only |
| `lands` | `id`, `owner_id`, `name`, `lat`, `lng`, `area_acres`, `display_unit`, `attributes`, `archived` | Saved lands (MVP: point + typed area); owner-only RLS |
| `bookings` | `id`, `farmer_id`, `provider_id`, `service_type`, `quantity`, `land_id`, `distance_km`, `*_cost_tk`, `price_snapshot`, `status`, `expires_at` | Demo booking lifecycle; price snapshot at request time |

`providers` also gained `owner_id uuid` (links a provider row to an auth user, FR-14).

### RPCs

| RPC | Signature | Returns |
|---|---|---|
| `nearby_providers` | `(p_lat, p_lng, p_radius_km, p_service)` | `id, name, lat, lng, distance_km, price, available` (Haversine) |
| `nearby_providers_road` | same | same, `distance_km` = road km (Dijkstra; Haversine per unreachable provider) |
| `road_distance_km` | `(f_lng, f_lat, t_lng, t_lat)` | km, or `-1` if unreachable |
| `road_path` | `(f_lng, f_lat, t_lng, t_lat)` | GeoJSON `LineString` text or `null` |
| `nearest_vertex_id` | `(p_lng, p_lat)` | nearest `road_vertices.id` |
| `booking_contact` | `(p_booking_id uuid)` | provider name/phone/lat/lng — only for the farmer who owns an `Accepted` booking (D-21) |

**Client loaders:** on Supabase, `services/geoClient.js` loads `fetchAllProviders()` and `fetchAllProviderServices()` together, so every provider carries a `services` map (`price`, `price_per_acre` / `price_per_kg`, `available`). This drives marker filtering and the client-side fallback.

### Current dataset

- 100 synthetic providers (`Provider_0`…`Provider_99`) with real Rangpur coordinates.
- 210 service offers: seed 66, sprayer 73, tractor 71.
- Seed offers carry 8 varieties with deterministic per-kg prices: potato, bean, rice, maize, mustard, lentil, wheat, jute.
- Prices: per acre for tractor/sprayer; per kg for seed (base `price_per_kg` + `varieties`). Currency: Tk.
- Road graph: 33,220 vertices, 34,159 edges (~6.2 MB JSON), built from OSM for the Rangpur grid bbox.
- **Synthetic data must always be labelled as demo data.**

---

## 8. Matching business rules (must stay consistent)

### Eligibility

A provider is a candidate only if:

1. It offers the requested `service_type`.
2. `available = true`.
3. `distance_km ≤ max_distance_km`.
4. `total_cost_tk ≤ max_total_cost_tk`.

### Cost

```
service_cost = seed ? price_per_kg × kg_needed : price_per_acre × acres

# Seed requests with a selected variety:
# price_per_kg = varieties[seed_type].price_per_kg
# Providers that do not sell that variety are excluded.
# Legacy data without `varieties` uses the base price_per_kg.

travel_cost  = distance_km × travel_cost_per_km_tk
total_cost   = service_cost + travel_cost
```

### Score (lower is better)

```
score = 0.7 × (total_cost / max_total_cost_tk)
      + 0.3 × (distance_km / max_distance_km)
```

### Distance ladder

| Order | Source | Reported as |
|---|---|---|
| 1 | pgRouting road distance | `road` |
| 2 | PostGIS `ST_DistanceSphere` Haversine | `haversine` |
| 3 | Client Haversine over `db.geo.json` | `json-server` |
| 4 | Map only, no match | status badge only |

Timeouts: Supabase requests 8 s, axios 5 s. A failed first road probe caches Haversine mode; a timeout during a match degrades that match only.

---

## 9. Commands and setup

### App

```bash
npm install
npx expo start        # Expo Go — MapLibre will not work
npm run android       # Android dev build — required for MapLibre + expo-location
npx expo prebuild --platform android   # after adding/changing a native module
npm run web           # Web preview
npm run lint          # ESLint
```

Emulator GPS for testing the location picker:

```bash
adb emu geo fix 89.2752 25.7439   # note: longitude first, then latitude
# or: emulator Extended Controls → Location → set + send
```

### Data / backend

```bash
npm run generate-geo     # db.json -> db.geo.json + providers.geojson
npm run add-seed-varieties  # add 8 per-variety seed prices to db.geo.json
npm run seed-supabase    # providers/services -> Supabase (idempotent upsert)
npm run create-demo-accounts  # demo farmer + provider logins, links Provider_0
npm run check-auth -- --email <demo> --password <demo>  # auth + RLS smoke test
npm test                 # unit tests (units, booking status)
npm run build-roads      # OSM -> road-data.json/sql + preview/roads.geojson
npm run upload-roads     # road graph -> Supabase (batched)
npm run check-roads      # live pgRouting sanity checks
npm run preview-match    # CLI ranking scenarios
npm run build-preview    # static Leaflet preview
```

### First-time database setup order

1. Create/reuse a Supabase project and put the URL + keys in `.env`.
2. Run the migrations in order (`supabase/migrations/`): extensions → core → routing → user_profiles → lands → bookings.
3. Enable the Email auth provider and disable email confirmation for the demo.
4. `npm run seed-supabase` (adds `seed_varieties`).
5. `npm run create-demo-accounts` (creates the two demo logins).
6. `npm run check-auth -- --email … --password …` (terminal auth/RLS check).
7. `npm run build-roads` → `npm run upload-roads` → `npm run check-roads` (road mode; optional but needed for the thesis comparison).
8. On the Android machine: `npm install` → `npx expo prebuild --platform android` → `npm run android`.

`docs/demo-runbook.md` is the step-by-step version with expected results and troubleshooting.

### 9.1 Local development strategy (proposed, not implemented yet)

> **Status 2026-12-07:** the repo now contains versioned migrations
> (`supabase/migrations/`), so the schema half of this plan is done. The local
> Docker stack itself is still deferred (Docker is not installed on the current
> machine); the cloud dev project is the active environment.

**Short answer: yes — and pgRouting works locally.** The Supabase CLI local stack runs the `supabase/postgres` image, which bundles PostGIS **and pgRouting**. Because the app talks to Supabase through PostgREST RPCs, keeping the same `supabase-js` calls means almost no app code changes. The database simply moves from the cloud project to Docker on your PC.

#### Options

| Option | What runs locally | App changes | Verdict |
|---|---|---|---|
| **A. Supabase CLI stack** | Postgres + PostGIS + pgRouting + PostgREST + Studio + Auth/Storage | Only `EXPO_PUBLIC_SUPABASE_URL` / keys | **Recommended** |
| B. Plain Postgres container | Postgres + PostGIS + pgRouting only | Needs PostgREST + a `/rest/v1` proxy, or a new API client | Good for SQL/routing experiments |
| C. json-server + local Postgres | UI against JSON, SQL via `psql` | None, but app still isn't using local DB | Not a full local setup |
| D. Self-hosted Supabase compose | Full Supabase stack manually | Same as A, more ops work | Overkill for now |

#### What works locally with Option A

| Capability | Local support |
|---|---|
| `providers`, `provider_services` tables | Yes |
| `nearby_providers` (PostGIS Haversine) | Yes |
| `nearby_providers_road` (pgRouting Dijkstra) | Yes — enable `pgrouting` |
| `road_distance_km`, `road_path`, `nearest_vertex_id` | Yes |
| RLS policies and `anon` role | Yes |
| Supabase Studio at `http://localhost:54323` | Yes |
| Auth / Storage / Edge Functions (future) | Yes (local GoTrue, Storage, Deno) |
| Map tiles | External OpenFreeMap; needs internet |

#### Proposed repo changes

1. Add dev dependencies: `npm i -D supabase pg`.
2. Run `npx supabase init` (creates `supabase/config.toml`; keep the existing SQL files).
3. Move schema into versioned migrations:
   - `supabase/migrations/20261115000000_extensions.sql`
   - `supabase/migrations/20261115000100_core_schema.sql`
   - `supabase/migrations/20261115000200_routing_schema.sql`
   - Add `set search_path = public, extensions;` and create extensions explicitly:
     `create extension if not exists postgis with schema extensions;`
     `create extension if not exists pgrouting with schema extensions;`
4. Generate `supabase/seed.sql` from `db.geo.json` (providers + services only, using `on conflict` upserts) so `supabase db reset` is reproducible.
5. Add `scripts/load-local-roads.js` using the `pg` client to execute `supabase/road-data.sql` (or call `upload-roads.js` with local keys). Re-run after every `db reset`.
6. Add npm scripts:
   ```json
   "db:start": "supabase start",
   "db:stop": "supabase stop",
   "db:reset": "supabase db reset",
   "db:status": "supabase status",
   "db:build-seed": "node scripts/generate-seed-sql.js",
   "db:load-roads": "node scripts/load-local-roads.js"
   ```
7. Update the scripts' `.env` loader to prefer `.env.local`, then `.env`, then `process.env`.
8. Add `docs/local-development.md` with the setup runbook (or keep this section as the source of truth and link it).

#### Local env profile (`.env.local`, git-ignored)

```dotenv
EXPO_PUBLIC_SUPABASE_URL=http://localhost:54321
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key from `npx supabase status`>
SUPABASE_SERVICE_ROLE_KEY=<service-role key from `npx supabase status`>
LOCAL_DB_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
```

#### Device networking (important)

| Target | How to reach the local API |
|---|---|
| Web / iOS simulator | `http://localhost:54321` |
| Android emulator | `http://10.0.2.2:54321` **or** `adb reverse tcp:54321 tcp:54321` |
| Physical Android over USB | `adb reverse tcp:54321 tcp:54321`, then `http://localhost:54321` |
| Physical Android over Wi-Fi | `http://<PC-LAN-IP>:54321`; allow port 54321 in Windows Firewall |

- Expo inlines `EXPO_PUBLIC_*` at bundle time: restart Metro with `npx expo start -c` after changing env.
- Android may block cleartext HTTP in release builds; debug/dev builds usually allow it. If not, configure `usesCleartextTraffic` via `expo-build-properties`.
- Do **not** expose the local Supabase stack to an untrusted public network.

#### Verification runbook

```bash
npm i -D supabase pg
npx supabase init
npx supabase start            # first run downloads images
npx supabase status           # copy URL + anon/service keys into .env.local
npx supabase db reset         # extensions + schema + seed
npm run build-roads           # if road-data.sql/json do not exist
npm run db:load-roads         # load 33k vertices / 34k edges
```

```sql
select pgr_version();
select count(*) from road_vertices;          -- expected 33220
select count(*) from road_edges;             -- expected 34159
select road_distance_km(89.2752, 25.7439, 89.246135, 25.755885);
select count(*) from nearby_providers_road(25.7439, 89.2752, 18, 'tractor');
select road_path(89.2752, 25.7439, 89.246135, 25.755885);
analyze road_vertices;
analyze road_edges;
```

#### Caveats

- Docker Desktop needs roughly 2–4 GB RAM; the first `supabase start` pulls several images.
- `supabase db reset` wipes the local database, including the road graph — rerun the road loader.
- Never run `supabase db reset --linked`; that targets the cloud project.
- `road-data.sql` / `road-data.json` are generated and git-ignored; rebuild if missing.
- If `pgrouting` is not available, check `select * from pg_available_extensions where name = 'pgrouting';`. It is included in `supabase/postgres`; otherwise use the plain-Postgres option or a custom image.
- If the road RPC times out locally, check the `authenticator` role's `statement_timeout`; the app's 8 s client timeout still applies.
- Keep cloud Supabase as the deployment target; local is for development and benchmarking.

**Estimated effort:** 0.5–1 day for the stack + migrations + seed; another half-day for device networking, docs, and verification.

---

## 10. Current status, gaps, and technical debt

### Implemented (prototype)

- MapLibre map with provider markers, crosshair, results card.
- Service selection (tractor/sprayer/seed), acres/kg, distance/budget/travel-rate inputs.
- Supabase Haversine RPC.
- Supabase road-distance RPC via pgRouting.
- OSG road-graph build/upload pipeline.
- Road polyline rendering on the map.
- Client-side Haversine ranking fallback.
- json-server fallback.
- Simulator screen with timing output.
- CLI preview script.
- Tile-first farmer Home with an extensible service grid (Tractor, Sprayer, Seed).
- Service-filtered map with service-specific marker icons and best-match highlight.
- App-wide light/dark theme toggle; OpenFreeMap `dark` style on the map.
- Supabase provider offers loaded with providers (markers + client fallback).
- Provider detail sheet from a marker/best-card/result row: services, prices, availability, distance, contact state.
- Toast feedback for success, no results, degraded mode and errors; explicit retry on provider-load failure.
- Skeleton loading for the map route, provider card and match results.
- Seed catalogue page + in-map picker for 8 varieties (potato, bean, rice, maize, mustard, lentil, wheat, jute).
- Per-variety seed pricing in the dataset, schema, generator, seed script and ranking engine.
- Email + password auth with a persisted session, `user_profiles` and roles (prototype).
- Saved lands MVP: save from the map, reuse in a match, edit/archive, area in acre/decimal/bigha/hectare.
- Booking request with a price snapshot, farmer bookings list, cancel before acceptance.
- Provider inbox with RLS ownership, accept/decline, contact revealed only after acceptance.
- Provider self-serve (R0.3a): one-screen “Become a provider”, generated provider id, publish/draft state, owner RLS, per-service offers with availability, profile editing.
- Unit tests for conversions + booking status + provider validation; demo-account and auth-check scripts.

### Partially implemented / gaps

| ID | Gap | Impact | Suggested action |
|---|---|---|---|
| G-01 | ✅ Fixed 2026-11-16 — Home is now the tile-first farmer screen; Explore is hidden | — | — |
| G-02 | ✅ Fixed 2026-11-16 — tab bar explicitly configures Home, Find (map), Simulator | — | — |
| G-03 | `services/api.js` hardcodes `http://192.168.1.112:3000` | Breaks for other developers/devices | Move to `EXPO_PUBLIC_API_BASE_URL` |
| G-04 | ✅ Fixed 2026-11-16 — Supabase mode now loads `provider_services` with providers | — | — |
| G-05 | `rankCandidateRows()` does not re-check `max_distance_km` after road distance | Road candidates may exceed radius | Decide D-07 and implement post-road filter |
| G-06 | No auth, profiles, or roles | Cannot support provider accounts/booking | Phase 5–6 |
| G-07 | No booking/request persistence | Core target feature missing | Add `farmer_requests`, `bookings` |
| G-08 | Availability is static demo data | No real-time booking | Provider workspace |
| G-09 | No automated tests or CI | Regressions likely | Unit tests for formulas, RPC integration tests |
| G-10 | No staging/prod Supabase split | Data-accident risk | Create separate projects |
| G-11 | No structured logging/telemetry | Hard to diagnose field issues | Add client logger + match events |
| G-12 | Road graph only covers Rangpur bbox | Wrong/failed routing outside | Detect bbox and fall back; document coverage |
| G-13 | No GPS permission flow (map center used) | Less convenient/accurate | Add optional `expo-location` |
| G-14 | ✅ Fixed 2026-11-16 — Map card and Home footer show OpenStreetMap credit | — | — |
| G-15 | Input validation is thin (numeric coercion only) | Bad requests / divide-by-zero | Add validation + tests |
| G-16 | Theme choice is not persisted on native (web uses `localStorage`) | App returns to the phone theme after restart | Add AsyncStorage and rebuild the dev client |
| G-17 | Simulator screen still uses the old light-themed UI | Style mismatch in a demo | Reskin after the farmer flow is stable |
| G-18 | ✅ Fixed 2026-11-16 — tapping a marker, best card or result row opens provider details | — | — |
| G-19 | ✅ Partly fixed 2026-12-07 — provider phone lives in `user_profiles.phone` and is revealed via `booking_contact()` only after acceptance | — | Add a phone field to the provider onboarding form (R0.3) |
| G-20 | ✅ Resolved 2026-12-10 — live project migrated and seeded; seed varieties present | — | — |
| G-21 | ✅ Verified 2026-12-10 — one-screen provider publish, offers + availability, profile edit; live RLS proven (draft disappears from `nearby_providers` when unpublished) | — | — |
| G-26 | In-app seed offers carry no per-variety prices (base per-kg price only) | Seed matching for new providers uses the base price and shows the legacy-data warning | Add a variety editor in the offer form (R0.3b) |
| G-27 | No DB-level uniqueness on `providers.owner_id`; app guards by re-reading before insert | A race or an older client could create a second provider row (5 were created by a repeated failure and cleaned) | Add a partial unique index in a later migration |
| G-22 | Booking is a demo slice only: no counter-offer, expiry job, chat, job tracking, ratings | Not yet the FR-09 acceptance path | Extend after device verification |
| G-23 | ✅ Resolved 2026-12-10 — the project host resolves, keys are valid, and `check-auth` passes for both demo accounts | — | — |
| G-24 | ✅ Resolved 2026-12-10 — the road graph is already uploaded to the live project; local `road-data.*` remain git-ignored by design | — | — |
| G-25 | Saved lands are point + typed area only | No polygon, marks, photos, crop history (FR-19.1/19.3/19.4) | Add after the booking demo is verified |

### Explicit non-goals right now

Payments, real-time fleet tracking, crop advice, government integration, full offline maps, multi-district rollout, iOS App Store release.

---

## 11. Conventions and gotchas

- **Expo docs are versioned:** read <https://docs.expo.dev/versions/v54.0.0/> before writing app code (per `AGENTS.md`).
- **MapLibre needs a dev build:** don't promise map testing in Expo Go.
- **Never import MapLibre at the route module top level.** `app/(tabs)/map.tsx` lazy-loads `features/map/map-screen.tsx` behind an error boundary, so Expo Go / web show a "development build required" notice instead of crashing the whole route tree.
- **Never put a React Fragment directly inside `<GeoJSONSource>`.** MapLibre clones each child with a `source` prop; a Fragment receives it and throws `Invalid prop ... supplied to React.Fragment`. Pass a **keyed array of `<Layer>` elements** instead (fixed 2026-11-16).
- **No silent fallback:** every load failure, degraded distance mode, no-result match and invalid input must call `showToast(...)` and set the status pill. The provider-load failure also renders a retry card.
- **Loading is skeleton-first:** use `components/skeleton.tsx` for content areas; only buttons may use `ActivityIndicator`.
- **Provider contact:** `providers` has no phone column yet. The detail sheet supports `phone` / `contact_phone` when present and otherwise explains that contact is shared after an accepted booking.
- **Service catalogue is the single source of truth:** add a service to `constants/services.ts`; the Home grid, map filter, marker icon and quantity label all read from it. Keep IDs in sync with the DB `service_type` check.
- **Never use PostgREST `.upsert()` on `provider_services`.** `ON CONFLICT DO UPDATE` also rewrites the key columns (`provider_id`, `service_type`), which the owner grant deliberately excludes → “permission denied”. `services/provider.ts` therefore does read-then-insert-or-update.
- **One provider per account is enforced in the app, not the DB.** `fetchProviderByOwner` orders by `created_at` + `limit 1`, and `/provider/become` re-reads before inserting (G-27).
- **Seed IDs are duplicated deliberately:** `constants/seeds.ts` (UI) and `scripts/lib/seed-varieties.js` (data generation) must list the same 8 IDs. `provider_services.seed_varieties` uses the same JSON keys.
- **Provider self-serve (R0.3a):** one provider row per account (`providers.owner_id`), `published` on the row, one offer per service. New rows get a generated text id and start `published = false`.
- **Location policy (2026-12-11):** GPS, the map crosshair and manual coordinates all just move the camera — the crosshair is the single source of truth. Nothing is committed until **Use this point**.
- **Permission is requested only on an explicit tap.** Never auto-prompt on launch. A denial must leave the map + manual entry usable, with an inline explanation and **Open settings**. No background location is requested or configured.
- **`LocationPicker` is the only location UI.** Provider hub, map search point and (future) land point all use it, so GPS/map/manual behaviour cannot drift.
- **The picker's map is lazy-loaded** (`components/location-map.tsx`) for the same reason as `app/(tabs)/map.tsx`: MapLibre is a native module. Never import MapLibre into a provider/farmer screen directly.
- **GPS accuracy is shown, not hidden** (`±N m`), and a fix older than the session is never reused. A failed/timed-out fix degrades to map/manual with a toast.
- **Demo-area bounds live in `utils/geoBounds.ts`** and are shared by provider validation and the picker. Points outside Bangladesh are blocked before any write.
- **The `providers` map is keyed by display name, not id.** Seeded rows use the id as the name, which hid this for a long time. Anything that writes to the database (booking, offers) must use `provider.id`; `features/map/provider-details.tsx` resolves it from the row, and `map-screen` accepts either key or id for lookups.
- **Drafts are hidden by RLS, not by app code.** `nearby_providers*` run as the caller, so “public read providers” (`published = true or owner_id = auth.uid()`) filters drafts during matching. `services/geoClient.js` also drops `published === false` rows so an owner's draft never becomes a farmer pin.
- **Never send `id`, `owner_id`, or `published` on provider insert.** `id` is defaulted, `owner_id` defaults to `auth.uid()`, and the insert policy forces `published = false`.
- **Revoke before column grants.** Supabase's default table grants make column grants a no-op otherwise (migration 007 does this for `providers` and `provider_services`).
- **Typed routes quirk:** with `app/provider/index.tsx`, Expo emits `/provider` **and** `/provider/index`; if `.expo/types/router.d.ts` looks stale or lists `/../components/...` as routes, delete `.expo/types` and restart Metro (`npx expo start -c`).
- **Provider phone is never public.** The sheet shows a phone only when one is supplied; otherwise contact appears after an accepted booking (`booking_contact`).
- **New providers exist only in Supabase**, so the json-server fallback will not show them. Keep the live project working for demos.
- **Seed pricing:** when a seed variety is selected, price = `varieties[seed_id].price_per_kg`; providers without that variety are excluded. Legacy data uses the base `price_per_kg` and the app shows a warning. Re-run `npm run add-seed-varieties` + `npm run seed-supabase` after data changes.
- **Home → Map contract:** `router.push({ pathname: "/map", params: { service } })`. The map validates the param with `getService()` and ignores unknown values.
- **New screens use `useAppTheme()`**, not the template `Colors` / `useColorScheme`, so the light/dark toggle reaches them. Template components still follow the phone setting.
- **Migrations are the schema source of truth.** Add a new file under `supabase/migrations/` for every change (never edit one that has been applied). `supabase/schema.sql` and `routing-schema.sql` are kept as history only.
- **Auth is email + password for the prototype** (decision 2026-12-07); the session persists through AsyncStorage. Phone OTP is deferred until an SMS provider is budgeted.
- **Supabase grants ALL on `public` tables to `anon`/`authenticated` by default.** When a feature must restrict columns (e.g. `user_profiles.roles`, booking prices), `revoke` the table-level INSERT/UPDATE first, then grant only the allowed columns — otherwise the column grant is a no-op.
- **Booking statuses:** `Requested → Accepted | Declined | Cancelled`, plus derived `Expired` (24 h) and reserved `Completed`. `utils/bookingStatus.ts` is the single client-side rule source; the DB check constraint mirrors it.
- **Provider contact is never public.** `providers` has no phone column in the public read shape; `booking_contact(booking_id)` (security definer) returns the owner's profile phone only to the farmer who owns an `Accepted` booking (D-21).
- **Land area is stored in acres.** The entered unit is presentation only; convert with `utils/units.ts` (bigha is configurable, D-20).
- **Map styles:** light = OpenFreeMap `liberty`; dark = OpenFreeMap `dark` (verified to exist, no API key).
- **Theme persistence:** the choice is stored in AsyncStorage on native and `localStorage` on web, and restored on launch. The map style follows the resolved mode.
- **Expo font style:** in `app.json` → `expo-font`, Android accepts `"style": "normal" | "italic"`. `"regular"` causes AAPT `fontStyle` enum failures in release builds; the generated `android/.../res/font/xml_*.xml` uses `app:fontStyle="normal"`.
- **Two distance modes, one result shape:** every backend must return `{ best_provider, best_distance_km, best_total_cost_tk, ranked_candidates, dijkstra_time_ms, ranking_time_ms, success, distance_kind }`.
- **Distance kind is cached:** `_distanceKind` in `services/geoClient.js`; restart the app to re-probe after fixing routing.
- **Road distance ≥ straight-line distance** (except fallback cases); use this as a sanity check.
- **One-way roads:** `reverse_cost = -1` (blocked reverse). Routing calls use `directed := true` and expose a real `reverse_cost` column; the prototype's `directed := false` + `rcost` alias ignored one-ways and was fixed on 2026-12-07. Re-verify with `check-roads` after uploading.
- **Rural OSM gaps are normal:** some providers are not connected to the drivable graph; the SQL falls back to Haversine per provider.
- **Never ship the service-role key:** it belongs only in `.env` and Node scripts.
- **Keep synthetic data labelled:** `Provider_N` is not a real business.
- **Coordinate order:** database/GeoJSON uses `(lng, lat)`; app state uses `{ lat, lng }`. MapLibre props use `[lng, lat]`.
- **PostgREST timeout:** keep RPCs single-query and batched; avoid one Dijkstra per provider.
- **`db.geo.json` readiness:** grid generated from `db.json`; changing grid/region means regenerating and rebuilding roads.

---

## 12. Decision log

Add new decisions here (and to `doc.md` §12 if requirements change).

| Date | Decision | Rationale | Alternatives |
|---|---|---|---|
| 2026-11-12 | Use a single `context.md` as the operational handoff file | Easy for any session/provider to reload context | Per-topic notes, wiki |
| 2026-11-12 | Keep `doc.md` as the detailed SRS and `context.md` as the short map | Avoid duplicating deep specification | One giant file |
| 2026-11-12 | Prefer Supabase road routing, fall back to Haversine, then json-server | Never block the farmer on one backend | Hard fail, queue retry |
| 2026-11-16 | Home is a service-tile launcher; the map opens filtered by the chosen service | Farmer picks the job first; fewer irrelevant pins; each tile is deep-linkable | Map-first home, dropdown-only service picker |
| 2026-11-16 | The service catalogue lives in `constants/services.ts` | Adding harvester/labour/transport is a one-object change | Hardcoded tiles per screen |
| 2026-11-16 | App theme is a context with a manual light/dark toggle; map uses OpenFreeMap `dark` | Farmer-friendly readability and a controlled demo; no new native dependency | Per-screen colours, system-only theme |
| 2026-11-16 | Supabase `provider_services` are loaded with providers | Needed for service-filtered markers and the client fallback (fixes G-04) | Marker filter based on names / show all pins |
| 2026-11-16 | Provider details open in a bottom sheet from a pin, the best card or a result row | Farmers need services, price and contact in one place (FR-03.7) | Separate detail screen; no details |
| 2026-11-16 | All async outcomes use the global toast + status pill; provider-load failure also shows a retry card | No silent fallback: the farmer must know whether it worked and why | Silent console logs; alert dialogs |
| 2026-11-16 | Content loading uses skeletons; only buttons use a spinner | Avoids blank screens and old-style spinners | Full-screen spinner; blank map |
| 2026-11-16 | Seed varieties use one `seed_varieties jsonb` column on `provider_services`, not a new table | One row per provider/service stays intact; RLS and the existing RPC need no change | `provider_seed_offers` table; one row per variety |
| 2026-11-16 | Seed tile opens a catalogue page; the map also has an inline seed picker | The catalogue satisfies the "different page" requirement while the picker keeps matching fast | Map-only picker; catalogue-only flow |
| 2026-12-07 | Prototype auth is email + password; phone OTP deferred | No SMS cost/accountability while iterating; Supabase email auth is enough to prove identity + RLS. OTP remains the target for the pilot production build | Phone OTP now; anonymous-only accounts |
| 2026-12-07 | Use the cloud Supabase dev project now; local CLI stack later | Docker is not installed on the current machine; migrations in the repo keep the schema reproducible | Local stack first; plain Postgres container |
| 2026-12-07 | Demo-first booking slice: `Requested → Accepted/Declined/Cancelled` with demo accounts | Proves the end-to-end story for Monday; full state machine (counter/expiry/chat/jobs) follows | Build the full FR-09 lifecycle first |
| 2026-12-07 | Saved lands start as point + typed area | Fastest path to AT-16; polygon drawing/marks are additive and deferrable | Polygon-first; point-only forever |
| 2026-12-07 | Provider phone lives on `user_profiles`, revealed by a security-definer RPC after acceptance | Keeps phone out of public provider reads while still giving the farmer contact details (D-21) | Add `providers.phone` with column grants; masked calls |
| 2026-12-07 | Road routing now uses `directed := true` with `reverse_cost` | The prototype ignored one-way streets, so "road distance" could use illegal reverse travel | Keep undirected routing and document it |
| 2026-12-07 | Booking stores a price snapshot + land reference | Price changes must not alter existing requests (FR-09.8) | Recompute from live offers |
| 2026-12-10 | Provider onboarding is **one screen** (business + one offer + publish), not a wizard | Fastest path to a demoable provider; resumable draft is the stretch goal (D-22 covers the wizard later) | Multi-step wizard first |
| 2026-12-10 | One hub per provider by reusing `providers.lat/lng` | No new table for the MVP; `provider_hubs` + equipment arrive with FR-14.2/FR-18 | `provider_hubs` table now |
| 2026-12-10 | Self-served providers show an “Unverified (demo)” badge; seeded rows keep “Demo provider” | Verification needs documents/field agents (FR-14.8); honesty rule R-02/R-26 | Hide verification state |
| 2026-12-10 | A seed offer published in-app uses the base per-kg price (no variety prices) | The one-screen form has no variety editor yet; matching already handles the legacy fallback | Add per-variety prices now |
| 2026-12-11 | One shared `LocationPicker` (GPS / map / manual) for providers, farmers and guests | Same behaviour everywhere; one place for permission and validation rules | Separate pickers per screen |
| 2026-12-11 | GPS is a starting point, not a lock: the user refines on the map before confirming | Coarse GPS (±5–20 m) is rarely exact enough for a plot or hub; map+zoom gives metre-level control | Confirm directly on the GPS fix |
| 2026-12-11 | No reverse geocoding, no background tracking in this slice | Keeps the build small and avoids online/accuracy edge cases; address stays typed by the provider | Add `reverseGeocodeAsync` + autofill |
| 2026-12-13 | Sign-up asks Farmer vs Provider; providers resume into onboarding after confirmation | One tap saved, and the intent survives the email-confirmation gap via AsyncStorage | Let users decide later from Home |
| 2026-12-13 | `provider_owner` is granted by a DB trigger, not the client | Roles are deliberately not client-writable; the trigger runs as definer on provider insert | Client role update / admin script |
| 2026-12-13 | For the demo, keep email confirmation OFF (dashboard) instead of building SMTP now | Zero cost, unblocks sign-up today; the deep-link + SMTP path is documented for production | Build the full email flow first |
| 2026-12-13 | Input errors render in an in-sheet `InlineNotice`, not the global toast | Android modal windows sit above the root view, so the app-wide toast is invisible exactly when a sheet rejects input; fighting z-order is not worth it | Re-implement toasts as in-sheet portals |
| 2026-12-13 | `bookings.distance_kind` is a real column (`road`/`haversine`, nullable) | The cost is only honest if the card can say which distance produced it; nullable keeps pre-migration rows readable, and `normalizeDistanceKind()` absorbs the `json-server` fallback | Keep it only inside `price_snapshot` |

### Open decisions (see `doc.md` §12 for full list)

- D-01: synthetic vs real provider data for the demo.
- D-02: booking model (instant vs request/accept).
- D-03: payment scope.
- D-07: re-apply max distance after road distance.
- D-08: tie-breaker for equal scores.
- D-12: keep json-server as an official offline mode.
- D-13: GPS default vs map-center default.
- D-18: providers outside the road bbox.

---

## 13. Context update log

| Date | Version | Change | By |
|---|---|---|---|
| 2026-11-12 | 0.1 | Created `context.md`; documented stack, repo map, architecture, rules, current gaps, handoff snapshot | AI draft for Sadik |
| 2026-11-12 | 0.1 | Created `docs/doc.md` (SRS + working plan) | AI draft for Sadik |
| 2026-11-12 | 0.1 | Added documentation-maintenance rule to `AGENTS.md` | AI draft for Sadik |
| 2026-11-15 | 0.1 | Added local-development strategy (§9.1): Supabase CLI stack, pgRouting support, migrations/seed/road-loader plan, device networking, caveats | AI draft for Sadik |
| 2026-11-16 | 0.2 | Farmer UI shell: tile-first Home, service-filtered Map with service icons and best-match highlight, light/dark theme (Home + Map + tabs), themed tab bar, Supabase offers loaded with providers; added `docs/progress.md`; marked G-01/G-02/G-04 fixed | AI draft for Sadik |
| 2026-11-16 | 0.3 | Guarded the Map route: `app/(tabs)/map.tsx` now lazy-loads `features/map/map-screen.tsx` behind an error boundary, so Expo Go/web show a build notice and Home/Simulator stay usable; fixes the "missing default export"/"No route named map" cascade caused by the native module | AI draft for Sadik |
| 2026-11-16 | 0.4 | Fixed the `GeoJSONSource` Fragment crash (keyed Layer array); added the provider detail sheet (services/prices/availability/distance/contact), global toast feedback, skeleton loading, explicit provider-load error + retry, and no-silent-fallback status tones | AI draft for Sadik |
| 2026-11-16 | 0.5 | Seed varieties end-to-end: seed catalogue page, in-map picker, 8 per-variety prices for 66 providers, `provider_services.seed_varieties`, variety-aware ranking and provider detail prices; added `add-seed-varieties` script | AI draft for Sadik |
| 2026-11-16 | 0.6 | Fixed Android release build: `expo-font` `style: "regular"` is invalid (AAPT fontStyle enum); changed `app.json` to `"normal"` and patched the generated `xml_bangla_font.xml`. `:app:processReleaseResources` now passes | AI draft for Sadik |
| 2026-12-07 | 0.7 | R0.2 demo slice: 6 versioned migrations (incl. pgRouting `directed := true` fix), email/password auth with persisted session, saved lands MVP, booking request + provider inbox with price snapshots and RLS, unit/status tests, demo-account + auth-check scripts, demo runbook. Live auth blocked by an unreachable project host | AI implementation for Sadik |
| 2026-12-07 | 0.8 | Locked the Tue 8 Dec provider self-serve scope; added `docs/next-session.md` (step-by-step handoff), generated `supabase/setup-demo.sql`, added `npm run db:bundle`. No app-code changes | AI draft for Sadik |
| 2026-12-10 | 0.9 | Live Supabase project migrated with `setup-demo.sql` and verified: demo logins created, `check-auth` passes for farmer and provider, both distance RPCs return 200 (road 1.78 km vs Haversine 1.59 km), graph already uploaded. R0.2 fast-forwarded into `master`, pushed, tagged `r0.2-demo`; branch `feat/r03-provider-selfserve` created. Closed G-20/G-23/G-24. Noted email confirmation is still ON in the dev project | AI for Sadik, device check by Sadik |
| 2026-12-10 | 1.0 | R0.3a provider self-serve code: migration 007 (profile columns, publish state, owner RLS + column grants, offer extras), `services/provider.ts`, `app/provider/{index,become,profile,offers}.tsx` + layout, Home CTA (Become/Finish/Workspace), draft filtering, provider sheet description + “Unverified (demo)”, form validation + 10 tests (27 total). `tsc`/ESLint clean; emulator shows the new flow. Migration 007 still to be applied before publish can be tested | AI for Sadik |
| 2026-12-10 | 1.1 | Migration 007 applied; publish failed with “permission denied” because PostgREST `upsert` rewrites the PK columns. Fixed by read-then-write in `upsertOffer`, made provider lookup duplicate-safe, cleaned 4 empty duplicate drafts. Verified on the emulator: publish (Sadik Machinery, tractor Tk 1500/acre), offers, availability toggle both ways, Home → “Provider workspace”; server-side draft RLS proven. Added G-27 (owner uniqueness) | AI for Sadik |
| 2026-12-10 | 1.2 | Farmer-side loop verified: match → centre pin → sheet (description/address/5 yrs/UNVERIFIED) → Request booking created a `Requested` booking with the provider **uuid** (7500 Tk, deleted after the test). Fixed the map-key/id bug: seeded rows made “name == id” hide that the map keyed providers by name, which would have stored a name in `bookings.provider_id` for self-served providers | AI for Sadik |
| 2026-12-11 | 1.3 | Location input for every role: `expo-location` + config plugin (foreground only), `services/location.ts`, shared `LocationPicker` (GPS / Map / Manual), lazy `location-map`, `location-card` in the provider screens, `utils/geoBounds`, map GPS button + tappable coordinate pill, emulator GPS test (last-known + High accuracy, suppressed the Android accuracy dialog). Verified end-to-end incl. denial path and hub persistence | AI for Sadik |
| 2026-12-13 | 1.4 | Demo-ready sign-up: Farmer/Provider role choice, “Check your email” state + resend, forgot-password trigger, signup intent across confirmation, friendlier auth errors; migration 008 (provider owner role trigger + backfill). Verified on the emulator (sign-up → confirm → sign-in lands on provider onboarding; profile row auto-created); roles backfilled; audit doc added | AI for Sadik |
| 2026-12-13 | 1.5 | Work committed in three chunks (auth code, migration 008, docs) and pushed: `master` at `428ea6e`, `feat/signup-role-onboarding` at `5f4f903`. Confirmation toggle + SQL-editor migration 008 remain manual dashboard steps | AI for Sadik |
| 2026-12-13 | 1.6 | Wrote the supervisor report in `docs/report/` (pdfLaTeX, 15 emulator screenshots): working scenarios, FR coverage, evidence, risk register, next steps. Re-verified the farmer loop while capturing: sign-in, land save + reuse, booking request, provider workspace, picker. New finding: toast feedback is hidden behind open modal sheets (P2) | AI for Sadik |
| 2026-12-13 | 1.7 | Phase 0 closed and verified on the emulator. (a) Confirmation OFF confirmed (`mailer_autoconfirm: true`): a brand-new account signed up, published a provider and gained `['farmer','provider_owner']` from migration 008 with no client write. (b) Sheet feedback moved inside the sheet: `components/inline-notice.tsx` + `utils/sheetFeedback.ts`, wired into the land and booking forms, clears on typing; empty-name save now shows a red banner. (c) Migration 009 adds `bookings.distance_kind` (`road`/`haversine`) and the farmer card renders “by road”; `normalizeDistanceKind()` keeps `json-server` out of the constraint. (d) Caught a trap: migration 006 granted INSERT on an explicit column list, so the new column returned `42501 permission denied`, which the sheet misreported as “session expired” — added `grant insert (distance_kind)` in `d56bf02` and split the message mapping. 36/36 tests, `tsc` clean, ESLint 0 errors. Report risk table and figure 05 updated | AI for Sadik, device check by Sadik |

---

## 14. Copy-paste bootstrap prompt for a new session/provider

Paste this when starting with a different AI provider or a fresh session:

```text
You are working in the FarmHelper repository at D:\Sadik\FarmHelp\FarmerHelper.
The git root is D:\Sadik\FarmHelp; run npm commands from the FarmerHelper folder.

Before doing anything:
1. Read FarmerHelper/docs/context.md fully.
2. Read FarmerHelper/docs/doc.md sections 2 (current state), 6 (algorithms),
   8 (architecture), and 12 (open decisions).
3. Read FarmerHelper/AGENTS.md and follow the Expo SDK 54 versioned docs rule.
4. Run `git status` and `git log --oneline -5` to see recent changes.

Then:
- Treat docs/context.md as the living project state. Update its Session Handoff
  block and Context Update Log after any meaningful change.
- Do not overwrite uncommitted user changes (check git status first).
- Never commit or print secrets from .env.
- Keep the matching result contract and degradation ladder consistent.
- Ask before changing data semantics, scoring rules, or the database schema.

Current focus: <fill in>
Next action: <fill in>
```

---

*Keep this file accurate. A stale context file is worse than no context file.*
