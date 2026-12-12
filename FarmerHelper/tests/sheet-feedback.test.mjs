import assert from "node:assert/strict";
import test from "node:test";

import {
  bookingSaveErrorMessage,
  landSaveErrorMessage,
} from "../utils/sheetFeedback.ts";

test("land save errors name the demo-area problem", () => {
  assert.match(
    landSaveErrorMessage({ message: 'new row violates check constraint "lat_check"' }),
    /outside the demo area/i,
  );
  assert.match(
    landSaveErrorMessage({ message: "lng_check failed" }),
    /outside the demo area/i,
  );
});

test("land save errors explain an expired session", () => {
  assert.match(
    landSaveErrorMessage({ message: "new row violates row-level security policy" }),
    /sign in again/i,
  );
  assert.match(
    landSaveErrorMessage(new Error("JWT expired")),
    /sign in again/i,
  );
});

test("land save errors explain a lost connection", () => {
  assert.match(
    landSaveErrorMessage({ message: "TypeError: Failed to fetch" }),
    /no connection/i,
  );
});

test("land save errors keep an unknown message, else a fallback", () => {
  assert.equal(
    landSaveErrorMessage({ message: "duplicate key value violates unique constraint" }),
    "duplicate key value violates unique constraint",
  );
  assert.equal(landSaveErrorMessage(null), "Could not save the land. Try again.");
});

test("booking save errors are specific but never raw", () => {
  assert.match(
    bookingSaveErrorMessage({ message: "new row violates row-level security policy" }),
    /sign in again/i,
  );
  assert.match(
    bookingSaveErrorMessage({ message: "permission denied for table bookings" }),
    /not allowed/i,
  );
  assert.match(
    bookingSaveErrorMessage({ message: "Network request failed" }),
    /request was not sent/i,
  );
  assert.equal(
    bookingSaveErrorMessage(undefined),
    "Could not send the request. Try again.",
  );
});
