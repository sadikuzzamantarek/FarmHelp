/**
 * Provider self-serve data layer (FR-14 MVP, R0.3a).
 *
 * One provider row per account (`providers.owner_id`), publish state on the
 * row, and one offer per service. All writes rely on the owner RLS policies in
 * `supabase/migrations/20261208000100_provider_selfserve.sql`.
 */

import { getSupabase } from "./supabase";

const NOT_CONFIGURED =
  "Supabase is not configured. Add the Supabase keys to .env, then restart.";

export type ProviderServiceType = "tractor" | "sprayer" | "seed";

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
  service_type: ProviderServiceType;
  price: number;
  available?: boolean;
  min_charge?: number | null;
  notes?: string | null;
};

export type ProviderOffer = {
  provider_id: string;
  service_type: ProviderServiceType;
  price: number;
  available: boolean;
  min_charge: number | null;
  notes: string | null;
  seed_varieties?: Record<string, any> | null;
};

export type ProviderRow = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  owner_id: string;
  description: string | null;
  address: string | null;
  languages: string[] | null;
  years_experience: number | null;
  service_radius_km: number;
  published: boolean;
};

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error(NOT_CONFIGURED);
  return supabase;
}

/**
 * Turn Postgres/PostgREST errors into something a demo user can act on.
 * The most common failure is running the app before the migration is applied.
 */
export function providerErrorMessage(error: unknown): string {
  const message = String((error as any)?.message ?? error ?? "Something went wrong");
  if (/column .* does not exist|could not find the .* column/i.test(message)) {
    return (
      "The database is missing the provider self-serve migration. " +
      "Run supabase/migrations/20261208000100_provider_selfserve.sql in the SQL editor."
    );
  }
  if (/row-level security|permission denied/i.test(message)) {
    return "This account is not allowed to edit that provider profile.";
  }
  if (/invalid input syntax for type uuid/i.test(message)) {
    return "Your session is not a valid login. Sign out and sign in again.";
  }
  return message;
}

/** Create the draft row for the signed-in owner (published = false). */
export async function createProviderDraft(
  input: ProviderDraftInput,
): Promise<{ id: string; name: string; published: boolean }> {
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
    .select("id, name, published")
    .single();
  if (error) throw error;
  return data;
}

/** Update the profile fields the owner is allowed to change. */
export async function updateProviderProfile(
  id: string,
  patch: Partial<ProviderDraftInput>,
): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name.trim();
  if (patch.lat !== undefined) row.lat = patch.lat;
  if (patch.lng !== undefined) row.lng = patch.lng;
  if (patch.description !== undefined)
    row.description = patch.description.trim() || null;
  if (patch.address !== undefined) row.address = patch.address.trim() || null;
  if (patch.languages !== undefined) row.languages = patch.languages;
  if (patch.yearsExperience !== undefined)
    row.years_experience = patch.yearsExperience;
  if (patch.serviceRadiusKm !== undefined)
    row.service_radius_km = patch.serviceRadiusKm;

  if (Object.keys(row).length === 0) return;

  const { error } = await client().from("providers").update(row).eq("id", id);
  if (error) throw error;
}

/** Publish the draft so farmers can match it. */
export async function publishProvider(id: string): Promise<void> {
  const { error } = await client()
    .from("providers")
    .update({ published: true })
    .eq("id", id);
  if (error) throw error;
}

/** All offers owned by this provider. */
export async function listMyOffers(providerId: string): Promise<ProviderOffer[]> {
  const { data, error } = await client()
    .from("provider_services")
    .select("provider_id, service_type, price, available, min_charge, notes, seed_varieties")
    .eq("provider_id", providerId);
  if (error) throw error;
  return (data ?? []) as ProviderOffer[];
}

/**
 * Create or update one offer. `price` is per acre for tractor/sprayer and per
 * kg for seed — the same contract as the seed data and the matching engine.
 *
 * This is a read-then-write instead of a PostgREST upsert on purpose: an
 * `ON CONFLICT DO UPDATE` also tries to UPDATE the key columns
 * (`provider_id`, `service_type`), which the owner grant deliberately does not
 * allow — the database answered "permission denied" instead of upserting.
 */
export async function upsertOffer(
  providerId: string,
  offer: ProviderOfferInput,
): Promise<ProviderOffer> {
  const supabase = client();
  const columns =
    "provider_id, service_type, price, available, min_charge, notes, seed_varieties";

  const { data: existing, error: readError } = await supabase
    .from("provider_services")
    .select("provider_id")
    .eq("provider_id", providerId)
    .eq("service_type", offer.service_type)
    .maybeSingle();
  if (readError) throw readError;

  if (existing) {
    const { data, error } = await supabase
      .from("provider_services")
      .update({
        price: offer.price,
        available: offer.available ?? true,
        min_charge: offer.min_charge ?? null,
        notes: offer.notes ?? null,
      })
      .eq("provider_id", providerId)
      .eq("service_type", offer.service_type)
      .select(columns)
      .single();
    if (error) throw error;
    return data as ProviderOffer;
  }

  const { data, error } = await supabase
    .from("provider_services")
    .insert({
      provider_id: providerId,
      service_type: offer.service_type,
      price: offer.price,
      available: offer.available ?? true,
      min_charge: offer.min_charge ?? null,
      notes: offer.notes ?? null,
    })
    .select(columns)
    .single();
  if (error) throw error;
  return data as ProviderOffer;
}

/** Availability toggle (FR-14.3). */
export async function setOfferAvailability(
  providerId: string,
  serviceType: ProviderServiceType,
  available: boolean,
): Promise<void> {
  const { error } = await client()
    .from("provider_services")
    .update({ available })
    .eq("provider_id", providerId)
    .eq("service_type", serviceType);
  if (error) throw error;
}
