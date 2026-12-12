/**
 * Friendly copy for failures that happen inside a modal sheet.
 *
 * A raw PostgREST message ("new row violates row-level security policy") is
 * accurate but useless to a farmer, and inside a sheet it is the only feedback
 * the user gets. Keep the mapping here so it is testable without a device.
 */

function messageOf(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message?: unknown }).message ?? "");
  }
  return String(error ?? "");
}

export function landSaveErrorMessage(error: unknown): string {
  const message = messageOf(error);
  if (/lat_check|lng_check|check constraint|out of range/i.test(message)) {
    return "That location is outside the demo area (Bangladesh). Move the map inside Rangpur.";
  }
  if (/row-level security|jwt|not authenticated/i.test(message)) {
    return "Your session expired. Sign in again, then save this land.";
  }
  if (/permission denied/i.test(message)) {
    return "This account is not allowed to save lands right now.";
  }
  if (/failed to fetch|network request failed|timeout/i.test(message)) {
    return "No connection right now. Try again when you are back online.";
  }
  return message || "Could not save the land. Try again.";
}

export function bookingSaveErrorMessage(error: unknown): string {
  const message = messageOf(error);
  if (/row-level security|jwt|not authenticated/i.test(message)) {
    return "Your session expired. Sign in again, then send the request.";
  }
  if (/permission denied/i.test(message)) {
    return "This account is not allowed to send requests right now.";
  }
  if (/failed to fetch|network request failed|timeout/i.test(message)) {
    return "No connection right now. The request was not sent.";
  }
  return message || "Could not send the request. Try again.";
}
