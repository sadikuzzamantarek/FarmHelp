/**
 * Booking status rules (FR-09 demo slice).
 *
 * The database stores the raw status; expiry is derived at read time so the
 * demo does not need a scheduled job. When job tracking and counter-offers
 * land, extend this module — it is the single source of truth for the client.
 */

export type BookingStatus =
  | "Requested"
  | "Accepted"
  | "Declined"
  | "Cancelled"
  | "Expired"
  | "Completed";

export const BOOKING_STATUSES: BookingStatus[] = [
  "Requested",
  "Accepted",
  "Declined",
  "Cancelled",
  "Expired",
  "Completed",
];

export type StatusTone = "ok" | "warn" | "error" | "muted";

export function isBookingStatus(value: unknown): value is BookingStatus {
  return BOOKING_STATUSES.includes(value as BookingStatus);
}

/**
 * `Requested` bookings past `expires_at` are shown as `Expired` without a
 * database write. Anything else is returned unchanged.
 */
export function effectiveStatus(
  status: BookingStatus,
  expiresAt?: string | null,
  now: number = Date.now(),
): BookingStatus {
  if (status !== "Requested" || !expiresAt) return status;
  const expiry = Date.parse(expiresAt);
  if (!Number.isFinite(expiry)) return status;
  return expiry <= now ? "Expired" : status;
}

/** The farmer may cancel only while the provider has not responded. */
export function canFarmerCancel(status: BookingStatus): boolean {
  return status === "Requested";
}

/** The provider may accept or decline only a fresh request. */
export function canProviderRespond(status: BookingStatus): boolean {
  return status === "Requested";
}

export function statusLabel(status: BookingStatus): string {
  switch (status) {
    case "Requested":
      return "Waiting for provider";
    case "Accepted":
      return "Accepted";
    case "Declined":
      return "Declined";
    case "Cancelled":
      return "Cancelled";
    case "Expired":
      return "Expired";
    case "Completed":
      return "Completed";
    default:
      return String(status);
  }
}

/**
 * The booking card labels the distance with its source, because a road value
 * and a straight-line value look identical but mean different things.
 */
export function distanceLabel(
  km: number | null | undefined,
  kind?: string | null,
): string {
  if (km == null || !Number.isFinite(km)) return "—";
  const value = `${Number(km).toFixed(1)} km`;
  return kind === "road" ? `${value} by road` : value;
}

/**
 * The database stores two distance sources; the client can also report
 * `json-server` for the offline fallback. Normalise before writing so the
 * check constraint stays strict and the meaning stays honest.
 */
export function normalizeDistanceKind(
  kind?: string | null,
): "road" | "haversine" | null {
  if (!kind) return null;
  return kind === "road" ? "road" : "haversine";
}

export function statusTone(status: BookingStatus): StatusTone {
  switch (status) {
    case "Accepted":
    case "Completed":
      return "ok";
    case "Requested":
      return "warn";
    case "Declined":
    case "Cancelled":
    case "Expired":
      return "error";
    default:
      return "muted";
  }
}
