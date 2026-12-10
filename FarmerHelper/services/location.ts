import * as Location from "expo-location";
import { Linking } from "react-native";

/**
 * Thin wrapper around expo-location (FR-13 setup, used by the map and the
 * provider hub). No UI here — screens decide how to explain failures.
 *
 * Permission policy: never prompt on launch. Callers invoke this only after an
 * explicit tap, and a denied result keeps the map/manual paths usable.
 */

const TIMEOUT_MS = 10_000;

export type LocationFix = {
  lat: number;
  lng: number;
  accuracy: number | null;
};

export type LocationFailureCode =
  | "denied"
  | "services_off"
  | "timeout"
  | "unavailable";

export type LocationResult =
  | ({ ok: true } & LocationFix)
  | { ok: false; code: LocationFailureCode; message: string };

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("location-timeout")),
      ms,
    ) as ReturnType<typeof setTimeout>;
    promise
      .then((value) => resolve(value))
      .catch(reject)
      .finally(() => clearTimeout(timer));
  });
}

/** One-shot foreground fix with permission + service checks. */
export async function getCurrentLocation(): Promise<LocationResult> {
  try {
    const servicesOn = await Location.hasServicesEnabledAsync();
    if (!servicesOn) {
      return {
        ok: false,
        code: "services_off",
        message:
          "Location services are off. Turn on GPS/location, or pick the point on the map.",
      };
    }

    let permission = await Location.getForegroundPermissionsAsync();
    if (permission.status !== "granted") {
      permission = await Location.requestForegroundPermissionsAsync();
    }
    if (permission.status !== "granted") {
      return {
        ok: false,
        code: "denied",
        message:
          "Location permission is off. Allow it in settings, or pick the point on the map.",
      };
    }

    // A recent fix is usually available and avoids a 10 s wait. 5 minutes at
    // ~2 km accuracy is still plenty for a hub/land pick; the user refines on
    // the map immediately afterwards.
    const lastKnown = await Location.getLastKnownPositionAsync({
      maxAge: 5 * 60_000,
      requiredAccuracy: 2000,
    });
    if (lastKnown) {
      return {
        ok: true,
        lat: lastKnown.coords.latitude,
        lng: lastKnown.coords.longitude,
        accuracy: lastKnown.coords.accuracy ?? null,
      };
    }

    const position = await withTimeout(
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        // Do not interrupt the user with Google's "Location Accuracy" dialog
        // on Android; the map fallback is always available.
        mayShowUserSettingsDialog: false,
      }),
      TIMEOUT_MS,
    );

    return {
      ok: true,
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracy: position.coords.accuracy ?? null,
    };
  } catch (error: any) {
    if (String(error?.message ?? "").includes("location-timeout")) {
      return {
        ok: false,
        code: "timeout",
        message:
          "GPS took too long (weak signal). Pick the point on the map instead.",
      };
    }
    return {
      ok: false,
      code: "unavailable",
      message:
        error?.message ??
        "Could not read the GPS position. Pick the point on the map instead.",
    };
  }
}

/** Opens this app's system settings so the user can re-enable permission. */
export async function openAppLocationSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // Nothing sensible to do if the OS refuses to open settings.
  }
}

/** "±12 m" or null when the fix has no accuracy. */
export function formatAccuracy(accuracy: number | null | undefined): string | null {
  if (accuracy == null || !Number.isFinite(accuracy)) return null;
  return `±${Math.max(1, Math.round(accuracy))} m`;
}
