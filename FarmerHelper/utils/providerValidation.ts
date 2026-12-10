import {
  DEMO_LAT_MAX,
  DEMO_LAT_MIN,
  DEMO_LNG_MAX,
  DEMO_LNG_MIN,
} from "./geoBounds.ts";

/**
 * Provider form validation (FR-14 MVP).
 *
 * Kept pure and framework-free so it can be unit tested with
 * `node --test tests/provider-validation.test.mjs`.
 */

/** The demo area bounds: Rangpur grid + margin (mirrors the land checks). */
export { DEMO_LAT_MIN, DEMO_LAT_MAX, DEMO_LNG_MIN, DEMO_LNG_MAX };

export type ProviderFormValues = {
  name: string;
  lat: number;
  lng: number;
  yearsExperience: number | null;
  serviceRadiusKm: number;
  price: number;
  minCharge: number | null;
};

/** Returns a list of plain-language problems; empty means valid. */
export function validateProviderForm(values: ProviderFormValues): string[] {
  const errors: string[] = [];

  if (!values.name || values.name.trim().length < 2) {
    errors.push("Enter a business name.");
  }

  if (
    !Number.isFinite(values.lat) ||
    values.lat < DEMO_LAT_MIN ||
    values.lat > DEMO_LAT_MAX
  ) {
    errors.push("Location is outside the demo area.");
  }

  if (
    !Number.isFinite(values.lng) ||
    values.lng < DEMO_LNG_MIN ||
    values.lng > DEMO_LNG_MAX
  ) {
    errors.push("Location is outside the demo area.");
  }

  if (
    values.yearsExperience != null &&
    (!Number.isFinite(values.yearsExperience) ||
      values.yearsExperience < 0 ||
      values.yearsExperience > 80)
  ) {
    errors.push("Years of experience must be between 0 and 80.");
  }

  if (
    !Number.isFinite(values.serviceRadiusKm) ||
    values.serviceRadiusKm < 1 ||
    values.serviceRadiusKm > 50
  ) {
    errors.push("Service radius must be between 1 and 50 km.");
  }

  if (!Number.isFinite(values.price) || values.price <= 0) {
    errors.push("Price must be greater than zero.");
  }

  if (
    values.minCharge != null &&
    (!Number.isFinite(values.minCharge) || values.minCharge < 0)
  ) {
    errors.push("Minimum charge cannot be negative.");
  }

  return errors;
}

/** Parse a numeric text input into a number, or null when blank. */
export function parseOptionalNumber(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}
