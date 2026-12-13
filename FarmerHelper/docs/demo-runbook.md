# FarmHelper — Demo Runbook (R0.2 booking slice)

> Purpose: take a **fresh Supabase project** to a working farmer → provider booking
> demo on a physical Android device. Everything here is demo data; no money moves.
>
> Status: code complete and type-checked, **not yet verified against a live database**.
> Tick the boxes as you go and record the result in `docs/progress.md`.

---

## 0. Preconditions

| Item | Why | Check |
|---|---|---|
| Active Supabase project | The URL in the current `.env` (`kodsqtpchprbxupbobsu`) does **not resolve** — likely deleted/paused | Supabase dashboard → Project Settings → API |
| `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY` | App reads them at bundle time | `.env` in `FarmerHelper/` |
| `SUPABASE_SERVICE_ROLE_KEY` | Migrations/seed/demo accounts only; never shipped | same `.env` |
| Email auth enabled, email confirmation **off** (demo only) | Sign-up returns a session immediately | Auth → Providers → Email |
| Node 20+ and npm | scripts + Metro | `node -v` |
| Android dev build machine | MapLibre and AsyncStorage are native modules | `npm run android` |

> Do not paste keys into docs, tickets, or chat. `.env` is git-ignored.

---

## 1. Apply the schema (in this order)

**Fastest path:** `npm run db:bundle`, then paste the whole of
`supabase/setup-demo.sql` into the SQL editor once. It contains the six
migrations below in order and is idempotent.

Otherwise run each file in **Supabase → SQL Editor**, in order:

| # | File | Adds |
|---|---|---|
| 1 | `supabase/migrations/20261207000100_extensions.sql` | PostGIS + pgRouting, `extensions` schema |
| 2 | `supabase/migrations/20261207000200_core_schema.sql` | `providers.owner_id`, `provider_services`, `nearby_providers` |
| 3 | `supabase/migrations/20261207000300_routing_schema.sql` | road tables + `nearby_providers_road`, `road_path`, `road_distance_km` (now `directed := true`) |
| 4 | `supabase/migrations/20261207000400_user_profiles.sql` | `user_profiles`, sign-up trigger, roles RLS |
| 5 | `supabase/migrations/20261207000500_lands.sql` | `lands` (point + typed area), owner-only RLS |
| 6 | `supabase/migrations/20261207000600_bookings.sql` | `bookings`, provider RLS, `booking_contact()` |

`supabase/schema.sql` and `supabase/routing-schema.sql` remain in the repo as
history; the migrations above are the source of truth.

**Road graph data is not committed.** To get road-distance matching:

```powershell
npm run build-roads      # OSM -> supabase/road-data.sql|json (needs internet)
npm run upload-roads     # needs SUPABASE_SERVICE_ROLE_KEY
npm run check-roads
```

If you skip this, matching still works with Haversine and the app says so.

---

## 2. Seed providers and demo accounts

```powershell
npm run seed-supabase          # 100 providers / 210 offers (with seed varieties)
npm run create-demo-accounts   # farmer + provider logins, links Provider_0
```

The demo script prints the two generated logins once. Override them with
`DEMO_FARMER_EMAIL`, `DEMO_PROVIDER_EMAIL`, `DEMO_PROVIDER_ID`, etc. if needed.

---

## 3. Verify auth from the terminal (no app needed)

```powershell
npm run check-auth -- --email farmer.demo@farmhelper.test --password "FarmDemo123!"
```

Expected: email provider enabled, confirmation off, tables reachable, profile
row created, `lands` visible only to the signed-in owner.

Then check the provider account:

```powershell
npm run check-auth -- --email provider.demo@farmhelper.test --password "FarmDemo123!"
```

Expected extra line: `owns provider Provider_0`.

> If `check-auth` says **Cannot reach** the host, the `.env` URL is wrong or the
> project is paused/deleted. Fix that before touching the app.

---

## 4. Rebuild the app

`@react-native-async-storage/async-storage` was added for session persistence,
so an old APK will crash on launch.

```powershell
npm install
npx expo prebuild --platform android
npm run android
```

Expo Go cannot show the map (MapLibre). Use the development build.

---

## 5. Device test script (Monday)

| # | Action | Expected |
|---|---|---|
| 1 | Launch the app → Home | Account card says "Guest", Sign in button visible |
| 2 | Sign in as **farmer** | Home shows the farmer name + My lands / My bookings |
| 3 | Find → move crosshair over Rangpur → tap the pin+ icon (top right) | "Save this land" sheet; save "North plot", 0.5 acres |
| 4 | My lands | North plot listed with 0.5 acres and coordinates |
| 5 | My lands → Use on map | Map centres on the land, area filled in, "Using North plot" banner |
| 6 | Find best provider | Best match card; note the road/Haversine badge |
| 7 | Tap best card → Request booking → Send request | Toast "Request sent"; booking appears in My bookings as "Waiting for provider" |
| 8 | Sign out → sign in as **provider** → Provider inbox | The request shows farmer name, quantity, total, note |
| 9 | Accept | Toast "Booking accepted"; status becomes Accepted |
| 10 | Sign out → sign in as **farmer** → My bookings | Status Accepted + provider phone + Call button |
| 11 | Cancel test: send another request, then Cancel request | Status Cancelled |
| 12 | Wrong password | Inline error, no crash |
| 13 | Airplane mode → reload app | Signed-in session restored; screens show an error/notice, no blank screen |

Statuses expire after 24 hours (shown as `Expired` without a database job).

---

## 6. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `Cannot reach …` in check-auth | stale/deleted project URL | create a new project, update `.env` |
| Sign-up succeeds but returns no session | email confirmation is ON (it is OFF in the demo project since 13 Dec) | disable it in the demo project |
| Sheet action does nothing, no message | pre-13 Dec build: toast renders behind modal sheets | rebuild; errors now render inside the sheet |
| `Profile row not found` warning | migration 004 not applied, or account created before it | apply 004, run `create-demo-accounts` |
| Land save fails with check constraint | crosshair outside Bangladesh bounds | move inside the demo area |
| `This request is no longer open` | someone already responded or it expired | refresh My bookings |
| Provider inbox says "does not own a provider" | `owner_id` not linked | `npm run create-demo-accounts` |
| Map tab shows "development build required" | Expo Go / web | use `npm run android` |
| No phone after acceptance | demo provider has no `user_profiles.phone` | `create-demo-accounts` sets one |

---

## 7. Not in this slice

Polygon land drawing, marks, chat, push notifications, job tracking, ratings,
counter-offers, provider onboarding wizard, phone OTP, offline cache, Bangla.
