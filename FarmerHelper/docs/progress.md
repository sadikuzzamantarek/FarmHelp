# FarmHelper — Progress Tracker

| Field | Value |
|---|---|
| Purpose | A short, honest log of what is built, what is in progress, and what comes next |
| Owner | Md Sadik Uz Zaman |
| Started | 2026-11-16 |
| Companion docs | `docs/context.md` (session handoff) · `docs/doc.md` (SRS) · `docs/PRD.md` |

> **Update rule:** add one row to the Work Log after each work session. Keep
> "Done" claims to things you actually ran on a device or verified with a
> command. Move finished backlog items to the Done column instead of deleting
> them — the thesis needs a record of the work.

## Status legend

| Symbol | Meaning |
|---|---|
| ✅ | Done and verified (device or command) |
| 🟡 | Implemented, needs device verification |
| 🚧 | In progress |
| ⬜ | Not started |
| 🧊 | Design-only / deferred |

---

## 1. Release snapshot

| Release | Theme | Status | Notes |
|---|---|---|---|
| R0.1 | Map + matching + road routing prototype | ✅ | Existing prototype, unchanged this session |
| R0.2 (UI shell) | Tile-first Home, service-aware Map, seed catalogue, provider details, light/dark theme | 🟡 | Code complete; needs `npm run android` check by the user |
| R0.2 (data) | Auth, saved lands, validation, offline cache | 🟡 | Demo slice done: email/password auth, saved lands (point + area), booking request, provider inbox. GPS, offline cache and Bangla pending |
| R0.3 | Provider profile + onboarding + booking | 🚧 | Provider inbox prototype works; onboarding wizard and full booking lifecycle not started |
| R0.4 | Job tracking, ratings, notifications | ⬜ | Not started |
| R0.5 | NASA/soil insight + crop suggestion | ⬜ | Not started |
| R1.0 | Ledger-lite, admin, hardening, pilot | 🧊 | Deferred |

---

## 2. Feature progress (prototype view)

| Feature | Status | Where | Notes |
|---|---|---|---|
| Provider discovery + ranking | ✅ | `utils/geoEngine.js`, Supabase RPCs | Working prototype |
| Road-distance routing + polyline | ✅ | `supabase/migrations/…routing_schema`, `services/supabase.js` | Working prototype; one-way fix needs a `check-roads` run |
| Haversine / json-server fallback | ✅ | `services/geoClient.js` | Working prototype |
| Simulator screen | ✅ | `app/(tabs)/simulate.jsx` | Untouched; still light-themed |
| Tile-first Home screen | 🟡 | `app/(tabs)/index.tsx` | New |
| Service catalogue (extensible) | 🟡 | `constants/services.ts` | Add one object to add a tile |
| Service-filtered map + service icons | 🟡 | `features/map/map-screen.tsx` | New |
| Provider detail sheet (pin / result tap) | 🟡 | `features/map/provider-details.tsx` | Services, prices, availability, distance, contact state |
| Seed catalogue page (8 varieties) | 🟡 | `app/seeds.tsx`, `constants/seeds.ts` | Potato, bean, rice, maize, mustard, lentil, wheat, jute |
| Per-variety seed prices | 🟡 | `db.geo.json`, `provider_services.seed_varieties`, `utils/geoEngine.js` | 66 providers × 8 varieties; deterministic demo prices |
| Toast + explicit status disclosure | 🟡 | `contexts/toast.tsx`, map screen | No silent fallback |
| Skeleton loading + retry | 🟡 | `components/skeleton.tsx`, map route/screen | No blank screens or full-screen spinner |
| Light/dark theme toggle | ✅ | `contexts/app-theme.tsx`, `components/theme-toggle.tsx` | Persisted on native (AsyncStorage) and web |
| Supabase offers loaded for markers/fallback | 🟡 | `services/supabase.js`, `services/geoClient.js` | Fixes G-04 |
| Auth / profiles / roles | 🟡 | `contexts/auth.tsx`, `services/auth.ts`, `app/auth.tsx`, `supabase/migrations/…user_profiles` | Email + password; session persists; live check pending |
| Saved lands (point + area) | 🟡 | `app/lands.tsx`, `components/land-form-modal.tsx`, `services/lands.ts` | Save from map, reuse, edit, archive |
| Land area units | ✅ | `utils/units.ts`, `tests/units.test.mjs` | acre/decimal/bigha/hectare; 9 tests |
| Booking request + price snapshot | 🟡 | `components/booking-form-modal.tsx`, `services/bookings.ts`, migration 006 | Requested → Accepted/Declined/Cancelled |
| Farmer bookings screen | 🟡 | `app/bookings.tsx` | Status, cancel, contact after acceptance |
| Provider inbox | 🟡 | `app/provider.tsx` | RLS-owned requests, accept/decline |
| Provider self-serve (profile/offers/publish) | ⬜ | planned → `docs/next-session.md` §5 | Locked for Tue 8 Dec |
| Booking status rules | ✅ | `utils/bookingStatus.ts`, `tests/booking-status.test.mjs` | 8 tests |
| Demo accounts + auth check | 🟡 | `scripts/create-demo-accounts.js`, `scripts/check-auth.js` | Needs a live project to pass |
| Versioned DB migrations | 🟡 | `supabase/migrations/` | 6 files; apply on a live project |
| One-way road routing fix | 🟡 | migration 003, `supabase/routing-schema.sql` (history) | Needs `check-roads` after upload |
| Saved lands + marks | 🟡 | — | Point + area only; polygon/marks pending |
| NASA/soil + crop suggestion | ⬜ | — | R0.5 |
| Automated tests | 🟡 | `tests/` | 17 unit tests (units, booking status); no CI/integration tests yet |

---

## 3. Work log

| Date | Work | Files | Verification |
|---|---|---|---|
| 2026-11-16 | Replaced the Expo template Home with a farmer-facing tile grid (Tractor, Sprayer, Seed + "more services" placeholder), a hero, and a "How it works" card | `app/(tabs)/index.tsx`, `components/service-tile.tsx`, `constants/services.ts` | `npx tsc --noEmit` passed; `npx expo lint` passed; device check pending |
| 2026-11-16 | Home tile taps open the Map with `?service=tractor|sprayer|seed` | `app/(tabs)/index.tsx`, `app/(tabs)/map.tsx` | Typecheck passed |
| 2026-11-16 | Map now filters markers to the selected service, uses service-specific marker icons, highlights the best match, limits pins to eligible providers after a search, and resets results when the service changes | `features/map/map-screen.tsx` | Typecheck passed |
| 2026-11-16 | Added an app-wide light/dark theme with a one-tap toggle on Home and Map; map switches to OpenFreeMap `dark` style in dark mode | `contexts/app-theme.tsx`, `constants/app-theme.ts`, `components/theme-toggle.tsx`, `app/_layout.tsx`, `app/(tabs)/map.tsx` | Typecheck passed |
| 2026-11-16 | Restructured the tab bar (Home · Find · Simulator), hid the template Explore tab, themed the tab bar | `app/(tabs)/_layout.tsx` | Typecheck passed |
| 2026-11-16 | Loaded `provider_services` with the provider list so markers can be filtered and the client fallback can rank Supabase providers | `services/supabase.js`, `services/geoClient.js` | Typecheck passed; needs Supabase run |
| 2026-11-16 | Split the map implementation into `features/map/map-screen.tsx` and made the route lazy + error-bounded, so Expo Go / web show a "development build required" notice instead of crashing the app | `app/(tabs)/map.tsx`, `features/map/map-screen.tsx` | Typecheck + lint passed; Expo Go fallback to be re-tested by the user |
| 2026-11-16 | Fixed the MapLibre `React.Fragment` crash inside `GeoJSONSource` by passing a keyed array of `Layer` elements instead of a Fragment | `features/map/map-screen.tsx` | Typecheck + lint passed |
| 2026-11-16 | Added a provider detail sheet: tap a pin, the best card or a result row to see name, services, prices, availability, distance and contact state | `features/map/provider-details.tsx`, `features/map/map-screen.tsx` | Typecheck + lint passed |
| 2026-11-16 | Added a global toast system and explicit status tones for load failure, offline data, road fallback, success, no results and invalid input; provider-load failure has a retry card | `contexts/toast.tsx`, `app/_layout.tsx`, `features/map/map-screen.tsx` | Typecheck + lint passed |
| 2026-11-16 | Replaced blank/spinner loading with skeletons for the map route, provider card and match results; the search button uses a small spinner while matching | `components/skeleton.tsx`, `app/(tabs)/map.tsx`, `features/map/map-screen.tsx` | Typecheck + lint passed |
| 2026-11-16 | Added 8 seed varieties to the dataset (66 providers) with deterministic per-variety prices; regenerating the dataset preserves them | `scripts/lib/seed-varieties.js`, `scripts/add-seed-varieties.js`, `scripts/generate-geo-data.js`, `db.geo.json` | `npm run add-seed-varieties` + `npm run preview-match` passed |
| 2026-11-16 | Added the seed catalogue page and the in-map seed picker; Seed tile now opens the catalogue | `app/seeds.tsx`, `constants/seeds.ts`, `app/(tabs)/index.tsx`, `features/map/map-screen.tsx` | Typecheck + lint passed |
| 2026-11-16 | Seed requests now rank by the selected variety's price; providers without that variety are excluded; provider details list every variety's price | `utils/geoEngine.js`, `services/geoClient.js`, `features/map/provider-details.tsx` | `preview-match` Potato scenario returned 11 providers |
| 2026-11-16 | Added `provider_services.seed_varieties` and included it in the Supabase seed script | `supabase/schema.sql`, `scripts/seed-supabase.js` | SQL/script updated; database run pending |
| 2026-11-16 | Fixed the Android release build: Expo font config used `"style": "regular"`, which AAPT rejects (valid: `normal` / `italic`); updated `app.json` and the generated `xml_bangla_font.xml` | `app.json`, `android/app/src/main/res/font/xml_bangla_font.xml` | `gradlew :app:processReleaseResources` → BUILD SUCCESSFUL |
| 2026-12-07 | Added 6 versioned Supabase migrations (extensions, core, routing, profiles, lands, bookings) and made migrations the schema source of truth | `supabase/migrations/*` | `npx tsc --noEmit` + ESLint passed; SQL pending a live project |
| 2026-12-07 | Fixed pgRouting to honour one-way streets (`directed := true`, real `reverse_cost`); the prototype's `directed := false` + `rcost` alias ignored them | `supabase/migrations/…routing_schema` | SQL only; verify with `npm run check-roads` after upload |
| 2026-12-07 | Added email/password auth with AsyncStorage session persistence, a profile/roles table and a sign-up trigger | `contexts/auth.tsx`, `services/auth.ts`, `app/auth.tsx`, `app/_layout.tsx`, `services/supabase.js` | tsc + ESLint passed; live auth blocked by an unreachable project host |
| 2026-12-07 | Added saved lands MVP: save the map crosshair as a named land with a typed area, reuse it, edit/archive it | `app/lands.tsx`, `components/land-form-modal.tsx`, `services/lands.ts`, `utils/units.ts`, map screen | tsc + ESLint + 9 unit tests passed |
| 2026-12-07 | Added booking requests with a price snapshot, a farmer bookings screen and cancel-before-acceptance | `components/booking-form-modal.tsx`, `services/bookings.ts`, `app/bookings.tsx`, `utils/bookingStatus.ts` | tsc + ESLint + 8 unit tests passed |
| 2026-12-07 | Added a provider inbox (accept/decline) with RLS ownership and a `booking_contact()` RPC that reveals the phone only after acceptance | `app/provider.tsx`, migration 006, provider detail sheet copy | tsc + ESLint passed; RLS needs a live project |
| 2026-12-07 | Added Home account card + quick links (My lands, My bookings, Provider inbox) and turned the "book" step from SOON to live | `app/(tabs)/index.tsx` | tsc + ESLint passed |
| 2026-12-07 | Persisted the light/dark theme on native with AsyncStorage (web keeps localStorage) | `contexts/app-theme.tsx` | tsc + ESLint passed |
| 2026-12-07 | Made one-way handling consistent end to end: `oneway=-1` now blocks the forward direction in `build-roads`, `road_distance_km` uses the traversed `agg_cost` (not the forward cost), and `check-roads` asserts road ≥ straight line | `scripts/build-roads.js`, migration 003, `scripts/check-roads.js` | `node --check` + tsc + tests passed; needs a graph rebuild + live check |
| 2026-12-07 | Prepared the Tue 8 Dec handoff: step-by-step instruction file, one-paste schema bundle and a bundle generator script | `docs/next-session.md`, `supabase/setup-demo.sql`, `scripts/build-schema-bundle.js`, `package.json` | `npm run db:bundle` generated 6 migrations; no app-code changes |
| 2026-12-07 | Added `npm test`, demo account creation and an auth/RLS check script; wrote the Monday demo runbook | `tests/*`, `scripts/create-demo-accounts.js`, `scripts/check-auth.js`, `docs/demo-runbook.md` | `npm test` 17/17 passed; `check-auth` fails fast on the dead project URL |

**Verification commands used this session**

```bash
npx tsc --noEmit                          # passed
npx eslint <changed files>                # passed (0 errors, 0 warnings)
npm test                                  # 17/17 passed
npm run check-auth                        # fails fast: project host does not resolve
node --check scripts/*.js                 # passed
```

No `npx expo start` / `npm run android` was run. Live auth/RLS could not be
exercised because `.env` points at `kodsqtpchprbxupbobsu.supabase.co`, which
does not resolve. Follow `docs/demo-runbook.md` on the Android machine.

---

## 4. UI decisions made this session

| Decision | Rationale |
|---|---|
| Home is a service-tile launcher, not the map | Farmer picks the job first; the map then opens already filtered |
| Service list is data, not hardcoded UI | `constants/services.ts` is the single place to add harvester, labour, transport, etc. |
| Map receives the service through a route param | Keeps Home and Map decoupled and makes every tile deep-linkable |
| Markers are filtered by service + availability | Removes irrelevant pins and matches the "relevant provider only" requirement |
| Service-specific marker icons and accent colours | Icon-first recognition for low-literacy users |
| Best match marker is highlighted | The farmer sees the recommendation on the map, not only in the card |
| Theme is an app-level context, not a per-screen prop | One toggle updates tabs, navigation, Home and Map consistently |
| Map dark mode uses OpenFreeMap's `dark` style | Verified the style URL exists; no API key needed |
| No new native dependencies | Avoids forcing a new dev build before the user verifies the UI |
| Provider details open in a bottom sheet | One place for services, prices, distance and contact; no extra route |
| Every async outcome gets a toast + status pill | No silent fallback: the farmer always knows if the search worked and why |
| Skeletons for content, spinner only inside buttons | Avoids blank screens and old-style full-screen spinners |
| Contact is shown only when the provider model has a phone | Honest demo data; phone sharing is planned for after an accepted booking |
| Seed varieties are stored as one `seed_varieties` JSONB column | Keeps one row per provider/service and avoids changing the RPC contract |
| Seed prices derive deterministically from the provider's base seed price | Regenerating the dataset produces stable, reproducible demo prices |
| Seed tile opens a catalogue page, with an in-map picker as a shortcut | Satisfies the "different page" request without slowing down repeat searches |

---

## 4b. Demo-slice decisions (2026-12-07)

| Decision | Rationale |
|---|---|
| Email + password auth for the prototype; phone OTP deferred | No SMS cost while iterating; email auth is enough to prove identity + RLS |
| Session persisted in AsyncStorage | Users should not sign in on every launch; also the first step toward offline caching |
| Saved lands start as point + typed area | Fastest route to AT-16; polygon/marks are additive |
| Land area stored in acres, displayed in the chosen unit | One canonical value; bigha stays configurable (D-20) |
| Booking request stores a price snapshot + land reference | Later price changes must not rewrite an existing request (FR-09.8) |
| Provider inbox uses RLS ownership, no separate admin endpoint | A provider can only read/answer their own bookings |
| Provider phone stored on the profile and revealed by `booking_contact()` after acceptance | Keeps contact private until a booking is accepted (D-21) |
| Expiry is derived at read time (`expires_at < now()`) | No scheduled job needed for the demo |
| `directed := true` in pgRouting | The prototype ignored one-way streets, which weakened the "real road distance" claim |

---

## 5. Known limitations (this UI slice)

| ID | Limitation | Impact | Next step |
|---|---|---|---|
| UI-01 | ✅ Fixed 2026-12-07 — theme choice persists on native via AsyncStorage (web still uses localStorage) | — | — |
| UI-02 | Simulator screen is still the old light-themed UI | Visible style mismatch when demoing | Reskin after the main flow is stable |
| UI-03 | The App still contains Expo template components (`explore`, `modal`, themed primitives) | Unused code and duplicate palettes | Remove after the farmer flow replaces them |
| UI-04 | ✅ Fixed 2026-11-16 — tapping a pin, best card or result row opens provider details | — | — |
| UI-05 | No "use my location" button (no `expo-location` installed) | Farmer must pan the map | Add `expo-location` when the data layer is built |
| UI-06 | Only three services exist; the "More services" tile is a placeholder | Expected for now | Add entries to `constants/services.ts` as services are agreed |
| UI-07 | No Bangla strings yet | Demo path is English | Add `i18n/` and Bangla labels for Home + Map first |
| UI-08 | The map does not exist in Expo Go (MapLibre is a native module) | Map tab shows a build notice; use `npm run android` | Expected: the app must be tested in its own dev build |
| UI-09 | Provider phone numbers are not in the database | Detail sheet shows "not shared yet" | Add `phone` during provider onboarding (R0.3) |
| UI-10 | Seed varieties are not yet in the live Supabase project | Until SQL + reseed, the app uses base seed prices and shows a warning | Run the migrations + `npm run seed-supabase` |
| UI-11 | Live auth/RLS is unverified; the `.env` project host does not resolve | Sign-in cannot work until a project is created/reactivated | Follow `docs/demo-runbook.md` §1–3 |
| UI-12 | Provider accounts are linked by a script, not an onboarding wizard | Providers cannot self-serve yet | Implement the locked scope in `docs/next-session.md` §5 (Tue 8 Dec) |
| UI-13 | Booking is a demo slice (no counter-offer, expiry job, chat, job tracking, ratings) | Not the full FR-09 lifecycle | Extend after Monday verification |
| UI-14 | Saved lands have no polygon, marks, photos or crop history | FR-19 is only partly met | Add after the booking demo is stable |
| UI-15 | Road data is absent locally (git-ignored) | Road mode falls back to Haversine until rebuilt | `npm run build-roads` → `upload-roads` |
| UI-16 | Booking distance is a straight-line estimate, even when the match used road distance | The booking snapshot may differ slightly from the ranked card | Store the match's distance/kind when creating the request (next iteration) |

---

## 6. Next actions (recommended order)

**Follow `docs/next-session.md` — it is the step-by-step version of this list.**

1. **Create/reactivate the Supabase project** and update `.env` (the current host does not resolve).
2. **Apply the schema in one paste**: `npm run db:bundle` → paste `supabase/setup-demo.sql` into the SQL editor; then `npm run seed-supabase` and `npm run create-demo-accounts`.
3. **Prove auth from the terminal**: `npm run check-auth -- --email farmer.demo@farmhelper.test --password "FarmDemo123!"` (then the provider account).
4. **Rebuild the app** (`npm install` → `npx expo prebuild --platform android` → `npm run android`) and run the device script in `docs/demo-runbook.md` §5.
5. **Implement provider self-serve** (locked scope, `docs/next-session.md` §5): profile + offers + publish + availability + “Become a provider”.
6. **Run the provider-flow test script** (`docs/next-session.md` §6) and record the results.
7. **Stretch only if green**: thin job tracking (accept → job → complete → farmer confirm).
8. **Rebuild the road graph** (`npm run build-roads` → upload → `check-roads`) and confirm one-way routing + road ≥ straight line.
9. Fix any layout issues found on 360×640 and on a large screen.
10. Then extend booking: counter-offer, expiry job, chat, ratings; add GPS (`expo-location`) and the offline cache.

---

## 7. Thesis track

| Item | Status | Notes |
|---|---|---|
| Matching + road-routing prototype | ✅ | Core technical contribution exists |
| Evaluation harness (road vs Haversine, 150–200 requests) | ⬜ | Build before feature freeze; ~1–2 days |
| Usability test (5–8 farmers) | ⬜ | Recruit early; lead time 1–2 weeks |
| Agronomy reviewer for crop rules | ⬜ | Needed before R0.5 |
| Final scope confirmed (D-33 core tier) | ⬜ | Recommended cut in `doc.md` §9.8 |
| Demo reset script | ⬜ | Needed for reliable demo day |

---

## 8. Changelog

| Date | Change |
|---|---|
| 2026-11-16 | Created this tracker; recorded the tile-first Home + service-filtered Map + light/dark theme session |
| 2026-12-07 | Recorded the demo slice: migrations, email/password auth, saved lands, booking request, farmer bookings, provider inbox, tests, demo runbook |
| 2026-12-07 | Added the 8 Dec instruction file (`docs/next-session.md`), one-paste schema bundle, and locked the provider self-serve scope |
