import { getSupabase } from "./supabase";
import { normalizeDistanceKind, type BookingStatus } from "../utils/bookingStatus";

/**
 * Booking requests (FR-09 demo slice: Requested -> Accepted | Declined | Cancelled).
 *
 * The farmer creates the request from a match result. The provider owner
 * accepts or declines it from the provider inbox. RLS decides who may read and
 * write; the client only sends the allowed columns.
 */

const NOT_CONFIGURED =
  "Supabase is not configured. Add the Supabase keys to .env, then restart.";

const BOOKING_SELECT =
  "id, farmer_id, provider_id, service_type, seed_type, quantity, land_id, " +
  "distance_km, distance_kind, service_cost_tk, travel_cost_tk, total_cost_tk, price_snapshot, " +
  "farmer_name, note, status, created_at, responded_at, expires_at, " +
  "provider:providers!bookings_provider_id_fkey(id, name, lat, lng)";

export type Booking = {
  id: string;
  farmerId: string;
  providerId: string;
  providerName: string;
  providerLat: number | null;
  providerLng: number | null;
  serviceType: string;
  seedType: string | null;
  quantity: number;
  landId: string | null;
  distanceKm: number | null;
  /** "road" or "haversine"; null on requests created before migration 009. */
  distanceKind: string | null;
  serviceCostTk: number | null;
  travelCostTk: number | null;
  totalCostTk: number | null;
  priceSnapshot: Record<string, unknown>;
  farmerName: string | null;
  note: string | null;
  status: BookingStatus;
  createdAt: string;
  respondedAt: string | null;
  expiresAt: string | null;
};

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error(NOT_CONFIGURED);
  return supabase;
}

function normalize(row: any): Booking {
  const provider = Array.isArray(row.provider) ? row.provider[0] : row.provider;
  return {
    id: row.id,
    farmerId: row.farmer_id,
    providerId: row.provider_id,
    providerName: provider?.name ?? row.provider_id,
    providerLat: provider?.lat != null ? Number(provider.lat) : null,
    providerLng: provider?.lng != null ? Number(provider.lng) : null,
    serviceType: row.service_type,
    seedType: row.seed_type ?? null,
    quantity: Number(row.quantity),
    landId: row.land_id ?? null,
    distanceKm: row.distance_km != null ? Number(row.distance_km) : null,
    distanceKind: row.distance_kind ?? null,
    serviceCostTk: row.service_cost_tk != null ? Number(row.service_cost_tk) : null,
    travelCostTk: row.travel_cost_tk != null ? Number(row.travel_cost_tk) : null,
    totalCostTk: row.total_cost_tk != null ? Number(row.total_cost_tk) : null,
    priceSnapshot: row.price_snapshot ?? {},
    farmerName: row.farmer_name ?? null,
    note: row.note ?? null,
    status: row.status as BookingStatus,
    createdAt: row.created_at,
    respondedAt: row.responded_at ?? null,
    expiresAt: row.expires_at ?? null,
  };
}

export async function createBooking({
  providerId,
  serviceType,
  seedType,
  quantity,
  landId,
  distanceKm,
  distanceKind,
  serviceCostTk,
  travelCostTk,
  totalCostTk,
  priceSnapshot,
  farmerName,
  note,
}: {
  providerId: string;
  serviceType: string;
  seedType?: string | null;
  quantity: number;
  landId?: string | null;
  distanceKm?: number | null;
  distanceKind?: string | null;
  serviceCostTk?: number | null;
  travelCostTk?: number | null;
  totalCostTk?: number | null;
  priceSnapshot?: Record<string, unknown>;
  farmerName?: string | null;
  note?: string | null;
}): Promise<Booking> {
  const { data, error } = await client()
    .from("bookings")
    .insert({
      provider_id: providerId,
      service_type: serviceType,
      seed_type: seedType ?? null,
      quantity,
      land_id: landId ?? null,
      distance_km: distanceKm ?? null,
      distance_kind: normalizeDistanceKind(distanceKind),
      service_cost_tk: serviceCostTk ?? null,
      travel_cost_tk: travelCostTk ?? null,
      total_cost_tk: totalCostTk ?? null,
      price_snapshot: priceSnapshot ?? {},
      farmer_name: farmerName ?? null,
      note: note?.trim() ? note.trim() : null,
    })
    .select(BOOKING_SELECT)
    .single();
  if (error) throw error;
  return normalize(data);
}

export async function listMyBookings(userId?: string): Promise<Booking[]> {
  let query = client()
    .from("bookings")
    .select(BOOKING_SELECT)
    .order("created_at", { ascending: false })
    .limit(50);
  // RLS can also expose the user's provider-side bookings, so filter explicitly.
  if (userId) query = query.eq("farmer_id", userId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(normalize);
}

export async function listProviderBookings(providerId: string): Promise<Booking[]> {
  const { data, error } = await client()
    .from("bookings")
    .select(BOOKING_SELECT)
    .eq("provider_id", providerId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []).map(normalize);
}

export async function respondToBooking(
  id: string,
  status: "Accepted" | "Declined",
): Promise<void> {
  const { data, error } = await client()
    .from("bookings")
    .update({ status, responded_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "Requested")
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("This request is no longer open.");
}

export async function cancelBooking(id: string): Promise<void> {
  const { data, error } = await client()
    .from("bookings")
    .update({ status: "Cancelled", responded_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "Requested")
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Only a pending request can be cancelled.");
}

/** Provider phone, revealed only to the farmer after acceptance (D-21). */
export async function fetchBookingContact(bookingId: string) {
  const { data, error } = await client().rpc("booking_contact", {
    p_booking_id: bookingId,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row
    ? {
        providerName: row.provider_name as string,
        providerPhone: (row.provider_phone as string | null) ?? null,
        providerLat: row.provider_lat != null ? Number(row.provider_lat) : null,
        providerLng: row.provider_lng != null ? Number(row.provider_lng) : null,
      }
    : null;
}
