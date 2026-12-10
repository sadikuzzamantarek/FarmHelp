# FarmHelper — Next Session Instruction File

> **Purpose:** everything needed to pull this repo on the main machine, verify the
> current build, implement the locked provider self-serve slice, and test it on
> **Tuesday 8 Dec 2026**.
>
> **Branch:** `feat/r02-demo-booking` · **Last updated:** 2026-12-07
> **Companion docs:** `docs/context.md` (state), `docs/demo-runbook.md` (current demo),
> `docs/progress.md` (tracker), `docs/doc.md` (SRS).

Tick boxes as you go. If a step fails, fix it before moving on — the later steps
assume the earlier ones pass.

---

## 0. Status at handoff

**Done and committed (no device test yet):**

- Email/password auth, persisted session, `user_profiles`, roles, RLS.
- Saved lands (point + typed area), unit conversion, reuse/edit/archive.
- Booking request with price snapshot, farmer bookings + cancel, provider inbox
  accept/decline, contact after acceptance, `booking_contact()` RPC.
- Versioned migrations (6) + pgRouting one-way fix.
- Unit tests (17), demo-account and auth-check scripts, theme persistence.

**Not done (this file's job):**

- Provider self-serve: profile, offers, publish, availability, `Become a provider`.
- Job tracking, chat/push, ratings, equipment, document verification, FR-18.

**Current blockers in this working copy:**

- `.env` still points at `kodsqtpchprbxupbobsu.supabase.co`, which **does not resolve**.
- `android/` and `supabase/road-data.json` are git-ignored and absent.
- No device/build has been run.

**Locked scope for Tuesday:** one-screen provider form (not the multi-step wizard),
single hub on `providers`, `unverified`/demo badge, all three services,
availability toggle. Stretch: draft resume, thin job tracking.

---

## 1. Pull and install

```powershell
cd <your main machine>\...\FarmerHelper
git fetch origin
git checkout feat/r02-demo-booking
git pull
npm install
```

If your machine already has another branch checked out, do **not** merge into
master yet — work on the branch, push commits, and merge later.

- [ ] Branch is `feat/r02-demo-booking`
- [ ] `npm install` completes
- [ ] `git log --oneline -3` shows the provider/booking commits

---

## 2. Supabase project setup (do this before touching the app)

### 2.1 Create the project

1. Create a new Supabase project (or reactivate one).
2. Copy the **Project URL**, **anon key**, and **service-role key** into `.env`:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key>
SUPABASE_SERVICE_ROLE_KEY=<service role key>
```

3. Auth → Providers → Email: **enabled**.
4. Auth → Email confirmation: **disabled** for the demo (otherwise sign-up returns
   no session).
5. Never commit `.env`.

### 2.2 Apply the schema — one paste

Run this once (it regenerates the bundle after any migration change):

```powershell
npm run db:bundle
```

Then in **Supabase → SQL Editor**, paste the whole of
`supabase/setup-demo.sql` and **Run**. It contains all 6 migrations in order and
is idempotent.

Alternative: run the 6 files in `supabase/migrations/` one by one, in filename
order.

- [ ] SQL editor finished without errors
- [ ] Table Editor shows `providers`, `provider_services`, `user_profiles`,
      `lands`, `bookings`, `road_vertices`, `road_edges`

### 2.3 Seed + demo accounts

```powershell
npm run seed-supabase
npm run create-demo-accounts
```

- [ ] 100 providers / 210 offers seeded
- [ ] farmer + provider demo logins printed
- [ ] `Provider_0` linked to the provider account

### 2.4 Prove auth/RLS from the terminal

```powershell
npm run check-auth -- --email farmer.demo@farmhelper.test --password "FarmDemo123!"
npm run check-auth -- --email provider.demo@farmhelper.test --password "FarmDemo123!"
```

Expected: email provider enabled, confirmation off, tables reachable, profile row,
`lands` visible only to the owner; the provider account additionally
`owns provider Provider_0`.

- [ ] farmer check passes
- [ ] provider check passes

> If it says **Cannot reach**, fix the `.env` URL first. Nothing else can work.

---

## 3. Build the app

`@react-native-async-storage/async-storage` is a native module, so a clean
rebuild is required.

```powershell
npx expo prebuild --platform android
npm run android
```

- [ ] App installs and launches
- [ ] Home shows the account card

---

## 4. Verify the current build (30 min)

Use `docs/demo-runbook.md` §5. Minimum:

- [ ] Sign in as farmer → save a land from the map → My lands shows it
- [ ] Use on map → match runs (road or Haversine badge)
- [ ] Request booking → appears in My bookings as “Waiting for provider”
- [ ] Sign in as provider → Inbox → Accept
- [ ] Farmer sees Accepted + phone + Call
- [ ] Cancel test on a second request works
- [ ] Wrong password shows an inline error

**Stop and fix any failure here before starting the provider feature.**

---

## 5. Implement provider self-serve (locked scope)

> **Status 2026-12-10:** steps 5.1–5.8 are implemented on
> `feat/r03-provider-selfserve` and **verified on the emulator** against the
> migrated live DB: publish, offers, availability toggle and draft RLS all work
> (`npx tsc --noEmit` clean, ESLint clean, `npm test` 27/27).
> Remaining: the provider-side inbox view for an app-created provider was not
> screenshotted (the same query path is covered by `Provider_0`); everything else
> in §6 has been exercised.

### Goal

A new account can become a provider, publish one offer, and then appear in a
farmer’s match — without scripts.

---

### Step 5.1 — Migration

Create `supabase/migrations/20261208000100_provider_selfserve.sql`:

```sql
-- Provider self-serve: profile fields, publish flow, owner RLS.
set search_path = public, extensions;

-- ---- 1. Provider profile + publish state ----
alter table public.providers
  add column if not exists description text,
  add column if not exists address text,
  add column if not exists languages text[] not null default array['bn','en']::text[],
  add column if not exists years_experience integer,
  add column if not exists service_radius_km numeric not null default 15,
  add column if not exists published boolean not null default true,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- Existing seeded rows stay published. New rows become drafts by default.
alter table public.providers alter column id set default gen_random_uuid()::text;
alter table public.providers alter column published set default false;
alter table public.providers alter column owner_id set default auth.uid();

-- ---- 2. Offer extras ----
alter table public.provider_services
  add column if not exists min_charge numeric,
  add column if not exists notes text;

-- ---- 3. RLS + grants (providers) ----
-- Supabase grants ALL on public tables by default; revoke the blanket write
-- grants first so the column grants below are real.
revoke insert, update, delete on public.providers from anon, authenticated;

drop policy if exists "public read providers" on public.providers;
create policy "public read providers" on public.providers
  for select using (published = true or owner_id = auth.uid());

drop policy if exists "owner creates provider" on public.providers;
create policy "owner creates provider" on public.providers
  for insert with check (owner_id = auth.uid() and published = false);

drop policy if exists "owner updates provider" on public.providers;
create policy "owner updates provider" on public.providers
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

grant insert (name, lat, lng, description, address, languages, years_experience, service_radius_km)
  on public.providers to authenticated;
grant update (name, lat, lng, description, address, languages, years_experience,
              service_radius_km, published, updated_at)
  on public.providers to authenticated;

-- ---- 4. RLS + grants (provider_services) ----
revoke insert, update, delete on public.provider_services from anon, authenticated;

drop policy if exists "public read services" on public.provider_services;
create policy "public read services" on public.provider_services
  for select using (
    exists (
      select 1 from public.providers p
      where p.id = provider_services.provider_id
        and (p.published = true or p.owner_id = auth.uid())
    )
  );

drop policy if exists "owner inserts services" on public.provider_services;
create policy "owner inserts services" on public.provider_services
  for insert with check (
    exists (
      select 1 from public.providers p
      where p.id = provider_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "owner updates services" on public.provider_services;
create policy "owner updates services" on public.provider_services
  for update using (
    exists (
      select 1 from public.providers p
      where p.id = provider_id and p.owner_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.providers p
      where p.id = provider_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "owner deletes services" on public.provider_services;
create policy "owner deletes services" on public.provider_services
  for delete using (
    exists (
      select 1 from public.providers p
      where p.id = provider_id and p.owner_id = auth.uid()
    )
  );

grant insert (provider_id, service_type, price, available, min_charge, notes, seed_varieties)
  on public.provider_services to authenticated;
grant update (price, available, min_charge, notes, seed_varieties)
  on public.provider_services to authenticated;
grant delete on public.provider_services to authenticated;
```

Then:

```powershell
npm run db:bundle     # regenerate setup-demo.sql
```

Apply **only this new migration** in the SQL editor (the first 6 are already
applied), or re-run the whole bundle (idempotent).

**Why no RPC change is needed:** `nearby_providers` and
`nearby_providers_road` are `security invoker` (no `security definer`), so the
new `providers` RLS policy already hides drafts from other users during matching.

- [x] Migration applied
- [x] `select id, name, published, owner_id from providers limit 3;` shows
      seeded rows with `published = true`, `owner_id = null`

---

### Step 5.2 — Extend the provider read shapes

`services/supabase.js`:

```js
// fetchAllProviders
.select("id, name, lat, lng, description, address, languages, years_experience, published")

// fetchProviderByOwner
.select("id, name, lat, lng, owner_id, description, address, languages, years_experience, service_radius_km, published")
```

`services/geoClient.js` (`loadGeoContext`, Supabase branch): after building
`providers`, drop drafts so a provider’s own unpublished row does not appear as
a farmer pin:

```js
const visible = rows.filter((r) => r.published !== false);
const providers = Object.fromEntries(
  visible.map((r) => [r.name || r.id, { ...r, services: offersByProvider[r.id] ?? {} }]),
);
```

- [x] `tsc` still passes (types are `any` in these JS files, so no new types needed)

---

### Step 5.3 — Provider data layer

Create `services/provider.ts`:

```ts
import { getSupabase } from "./supabase";

const NOT_CONFIGURED =
  "Supabase is not configured. Add the Supabase keys to .env, then restart.";

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error(NOT_CONFIGURED);
  return supabase;
}

export type ProviderDraftInput = {
  name: string;
  lat: number;
  lng: number;
  description?: string;
  address?: string;
  languages?: string[];
  yearsExperience?: number | null;
  serviceRadiusKm?: number;
};

export type ProviderOfferInput = {
  service_type: "tractor" | "sprayer" | "seed";
  price: number;
  available?: boolean;
  min_charge?: number | null;
  notes?: string | null;
};

export async function createProviderDraft(input: ProviderDraftInput) {
  const { data, error } = await client()
    .from("providers")
    .insert({
      name: input.name.trim(),
      lat: input.lat,
      lng: input.lng,
      description: input.description?.trim() || null,
      address: input.address?.trim() || null,
      languages: input.languages ?? ["bn", "en"],
      years_experience: input.yearsExperience ?? null,
      service_radius_km: input.serviceRadiusKm ?? 15,
    })
    .select("id, name, lat, lng, published")
    .single();
  if (error) throw error;
  return data;
}

export async function updateProviderProfile(
  id: string,
  patch: Partial<ProviderDraftInput>,
) {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) row.name = patch.name.trim();
  if (patch.lat !== undefined) row.lat = patch.lat;
  if (patch.lng !== undefined) row.lng = patch.lng;
  if (patch.description !== undefined) row.description = patch.description.trim() || null;
  if (patch.address !== undefined) row.address = patch.address.trim() || null;
  if (patch.languages !== undefined) row.languages = patch.languages;
  if (patch.yearsExperience !== undefined) row.years_experience = patch.yearsExperience;
  if (patch.serviceRadiusKm !== undefined) row.service_radius_km = patch.serviceRadiusKm;
  const { error } = await client().from("providers").update(row).eq("id", id);
  if (error) throw error;
}

export async function publishProvider(id: string) {
  const { error } = await client()
    .from("providers")
    .update({ published: true, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function listMyOffers(providerId: string) {
  const { data, error } = await client()
    .from("provider_services")
    .select("provider_id, service_type, price, available, min_charge, notes, seed_varieties")
    .eq("provider_id", providerId);
  if (error) throw error;
  return data ?? [];
}

export async function upsertOffer(providerId: string, offer: ProviderOfferInput) {
  const { data, error } = await client()
    .from("provider_services")
    .upsert(
      {
        provider_id: providerId,
        service_type: offer.service_type,
        price: offer.price,
        available: offer.available ?? true,
        min_charge: offer.min_charge ?? null,
        notes: offer.notes ?? null,
      },
      { onConflict: "provider_id,service_type" },
    )
    .select("provider_id, service_type, price, available")
    .single();
  if (error) throw error;
  return data;
}

export async function setOfferAvailability(
  providerId: string,
  serviceType: string,
  available: boolean,
) {
  const { error } = await client()
    .from("provider_services")
    .update({ available })
    .eq("provider_id", providerId)
    .eq("service_type", serviceType);
  if (error) throw error;
}
```

- [x] File created and `tsc` passes

---

### Step 5.4 — Auth context + Home entry

`contexts/auth.tsx`:

- Extend `ProviderLink` with `published: boolean`, `description`, `address`,
  `yearsExperience`.
- Map them in `toProviderLink`.
- Optionally expose `providerPublished = providerLink?.published ?? false`.

`app/(tabs)/index.tsx` (account links):

```tsx
{!providerLink ? (
  <QuickLink icon="storefront-plus-outline" label="Become a provider"
    onPress={() => router.push("/provider/become")} colors={colors} />
) : providerLink.published === false ? (
  <QuickLink icon="storefront-edit-outline" label="Finish provider setup"
    onPress={() => router.push("/provider/become")} colors={colors} />
) : (
  <QuickLink icon="storefront-outline" label="Provider workspace"
    onPress={() => router.push("/provider")} colors={colors} />
)}
```

Keep the existing “Provider inbox” link when `isProvider` is true, or replace it
with the workspace link above (workspace includes the inbox).

- [x] Home shows the right CTA for guest / draft / published provider

---

### Step 5.5 — Route restructure

Expo Router cannot have both `app/provider.tsx` and `app/provider/`.

```powershell
mkdir app/provider
git mv app/provider.tsx app/provider/index.tsx
```

Create `app/provider/_layout.tsx`:

```tsx
import { Stack } from "expo-router";

export default function ProviderLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
```

Existing routes become `/provider`, `/provider/profile`, `/provider/offers`,
`/provider/become`. The root `app/_layout.tsx` already registers `provider`; no
change needed there.

Add a small header row on `app/provider/index.tsx` with three chips:
**Inbox · Offers · Profile**, using:

```tsx
router.push("/provider/offers");
router.push("/provider/profile");
```

- [x] `/provider` still opens the inbox
- [x] Offers/Profile links appear

---

### Step 5.6 — Screens

**`app/provider/become.tsx`** (one-screen publish form):

- Inputs: business name, description, address, years of experience, lat/lng
  (prefilled from `params.lat/lng` or `DEFAULT_CENTER`), language toggle
  (bn/en), service chips from `SERVICES`, price, min charge, notes.
- If `providerLink` exists, prefill from it and update instead of create.
- Submit sequence:
  1. create draft (or update existing draft);
  2. `upsertOffer(id, { service_type, price, available: true, min_charge, notes })`;
  3. `publishProvider(id)` (skip if already published);
  4. `refresh()` from `useAuth()`;
  5. toast + `router.replace("/provider")`.
- If `providerLink.published`, show “You are already a provider” with links
  instead of the form.
- On failure after step 1, the draft remains; Home shows “Finish provider setup”.

**`app/provider/profile.tsx`**:

- Prefill from `providerLink`; save with `updateProviderProfile`; `refresh()`;
  toast on success/error.

**`app/provider/offers.tsx`**:

- `listMyOffers(providerLink.id)`.
- For each of the 3 services: show price/availability or “not offered”.
- Toggle availability with a `Switch` → `setOfferAvailability`.
- “Add/Edit” modal → `upsertOffer`.
- Keep it simple: one modal with service chips, price, min charge, notes.

**`features/map/provider-details.tsx`**:

- Under the provider name, show `provider.description` / `provider.address` /
  years when present.
- Add a small “Unverified (demo)” chip (verification is a pilot concern).

- [x] A draft can be created, published, and re-opened
- [x] Offers show the right price/availability
- [x] Provider card shows description

---

### Step 5.7 — Validation + tests

Create `utils/providerValidation.ts`:

```ts
export type ProviderFormValues = {
  name: string;
  lat: number;
  lng: number;
  yearsExperience: number | null;
  serviceRadiusKm: number;
  price: number;
  minCharge: number | null;
};

export function validateProviderForm(values: ProviderFormValues): string[] {
  const errors: string[] = [];
  if (values.name.trim().length < 2) errors.push("Enter a business name.");
  if (!(values.lat >= 20.5 && values.lat <= 26.8)) errors.push("Location is outside the demo area.");
  if (!(values.lng >= 88.0 && values.lng <= 92.8)) errors.push("Location is outside the demo area.");
  if (values.yearsExperience != null && (values.yearsExperience < 0 || values.yearsExperience > 80)) {
    errors.push("Years of experience must be between 0 and 80.");
  }
  if (!(values.serviceRadiusKm >= 1 && values.serviceRadiusKm <= 50)) errors.push("Service radius must be 1–50 km.");
  if (!(values.price > 0)) errors.push("Price must be greater than zero.");
  if (values.minCharge != null && values.minCharge < 0) errors.push("Minimum charge cannot be negative.");
  return errors;
}
```

Add `tests/provider-validation.test.mjs` (import `../utils/providerValidation.ts`)
covering: valid form, empty name, out-of-area coordinates, bad radius, zero price,
negative min charge. Then update `package.json`:

```json
"test": "node --test tests/units.test.mjs tests/booking-status.test.mjs tests/provider-validation.test.mjs"
```

- [x] `npm test` passes (27/27)
- [x] `npx tsc --noEmit` passes
- [x] ESLint on changed files passes

---

### Step 5.8 — Docs

Update **in the same session**:

- `docs/context.md`: Session Handoff (what changed, files, verification, blocker),
  Work in progress, Decision Log if a choice changed, Context Update Log.
- `docs/progress.md`: release snapshot, feature table (provider profile/offers),
  Work Log, limitations (remove “providers are script-only” once true), Next actions,
  Changelog.
- `docs/doc.md`: §2.6 snapshot, §3.1 status for FR-14/FR-17 (Partial), §5.2 schema
  (`providers` new columns), decision log if needed, Appendix E.
- `docs/next-session.md`: tick the boxes and record what failed.

---

## 6. Tuesday test script (provider flow)

| # | Action | Expected |
|---|---|---|
| 1 | Create/sign in as account P (no provider) | Home shows **Become a provider** |
| 2 | Fill the form, publish | Toast; Home shows **Provider workspace** |
| 3 | Workspace → Offers | The offer is listed with price + available |
| 4 | Edit price → save | New price shown |
| 5 | Sign out → sign in as farmer F → Find → match | P appears in the provider list |
| 6 | Open P’s card | Description/address shown, prices correct |
| 7 | Request booking | P appears in F’s My bookings as “Waiting for provider” |
| 8 | Sign out/in as P → Inbox → Accept | Status Accepted; F sees phone after refresh |
| 9 | P → Offers → toggle unavailable | F’s next match no longer includes P |
| 10 | Toggle back available | P appears again |
| 11 | Draft test: start a second account Q, publish nothing, kill the app | Home says **Finish provider setup** after relaunch |
| 12 | RLS test: F cannot see Q’s draft anywhere | No draft pin/card for F |

If a step fails: note the step number, the on-screen error/toast, and the Supabase
log line. That is enough to fix it quickly.

---

## 7. Stretch (only if the core is green)

**Thin job tracking** (target: request → accept → complete → farmer confirm):

- `jobs` table: `id`, `booking_id unique`, `status` (`scheduled|working|completed`),
  `actual_quantity`, `started_at`, `ended_at`, `confirmed_at`, `notes`.
- Trigger on `bookings` status → `Accepted` inserts a `jobs` row.
- RLS: provider owner updates their job; farmer reads + confirms.
- Provider Inbox: “Start” → “Complete” with actual quantity.
- Farmer My bookings: “Confirm completion” sets booking `Completed`.
- Notes: skip en_route/arrived, ratings, photos, disputes.

Do **not** start this before the provider flow passes the 12 steps above.

---

## 8. Commit workflow

```powershell
git status
git add -A
git commit -m "feat: provider self-serve profile, offers and publish"
git push -u origin feat/r02-demo-booking
```

Commit in small chunks if possible:

1. migration + read-shape changes;
2. data layer + auth/Home;
3. screens;
4. tests + docs.

---

## 9. What to report back

Copy this table into the chat / a note after testing:

| Item | Result | Notes |
|---|---|---|
| Supabase migrations | | |
| seed + demo accounts | | |
| check-auth (farmer) | | |
| check-auth (provider) | | |
| Android build | | |
| current demo script | | |
| provider flow steps 1–12 | | |
| errors / screenshots | | |

---

## 10. Traps to remember

- **Do not edit an applied migration.** Add `20261208…` as a new file.
- **Revoke before column grants.** Supabase’s default table grants make column
  grants a no-op otherwise (see 5.1).
- **`provider.tsx` vs `provider/`** is a route conflict — move the file to
  `provider/index.tsx`.
- **New providers get a generated id**; do not send `id` from the client.
- **Existing providers are `published = true`** because the column was added with
  a `true` default; new rows default to `false` afterwards.
- **No RPC edit needed** for drafts: RLS is enforced inside the invoker functions.
- **Seeded providers are untouched** by onboarding; the seed script only writes
  `id/name/lat/lng` and `provider_services` prices.
- **New providers exist only in Supabase**, so the json-server fallback will not
  show them. Keep the live project working.
- **AsyncStorage is native** → rebuild the app after pulling.
- **Email confirmation ON** = sign-up returns no session.
- **Road data is absent** → matches use Haversine; that is fine for this test.
- **Typed routes**: if `tsc` complains about `/provider/...` after adding files,
  start Metro once on the build machine (`npx expo start -c`) so Expo regenerates
  `.expo/types`.
- Never commit `.env` or paste keys into docs/chat.

---

*Keep this file current. When the provider flow is done, move the completed items
into `docs/progress.md` and replace §5 with the next slice (job tracking or
communication).*
