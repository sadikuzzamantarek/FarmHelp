/**
 * Coordinate helpers shared by the location picker, provider onboarding and the
 * land/map flows.
 *
 * The demo area is the Rangpur grid plus a generous margin; the database does
 * not enforce it, so the app blocks obviously wrong points before writing.
 */

export type LatLng = { lat: number; lng: number };

export const DEMO_LAT_MIN = 20.5;
export const DEMO_LAT_MAX = 26.8;
export const DEMO_LNG_MIN = 88.0;
export const DEMO_LNG_MAX = 92.8;

/** A finite number inside the WGS84 lat/lng ranges. */
export function isFiniteCoordinate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isValidLatLng(point: LatLng | null | undefined): boolean {
  if (!point) return false;
  return (
    isFiniteCoordinate(point.lat) &&
    isFiniteCoordinate(point.lng) &&
    point.lat >= -90 &&
    point.lat <= 90 &&
    point.lng >= -180 &&
    point.lng <= 180
  );
}

export function isInsideDemoArea(point: LatLng | null | undefined): boolean {
  if (!isValidLatLng(point)) return false;
  const p = point as LatLng;
  return (
    p.lat >= DEMO_LAT_MIN &&
    p.lat <= DEMO_LAT_MAX &&
    p.lng >= DEMO_LNG_MIN &&
    p.lng <= DEMO_LNG_MAX
  );
}

/** "25.74390, 89.27520" */
export function formatLatLng(point: LatLng, digits = 5): string {
  return `${point.lat.toFixed(digits)}, ${point.lng.toFixed(digits)}`;
}

/**
 * Parse a typed coordinate. Accepts a comma decimal separator and a leading
 * "+" so farmers can paste `25,7439`. Returns null when it is not a number.
 */
export function parseCoordinate(text: string): number | null {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}
