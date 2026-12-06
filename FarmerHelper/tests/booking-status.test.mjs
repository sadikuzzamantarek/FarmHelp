import assert from "node:assert/strict";
import test from "node:test";

import {
  canFarmerCancel,
  canProviderRespond,
  effectiveStatus,
  isBookingStatus,
  statusLabel,
  statusTone,
} from "../utils/bookingStatus.ts";

const now = Date.parse("2026-12-07T10:00:00.000Z");
const past = "2026-12-07T09:00:00.000Z";
const future = "2026-12-07T11:00:00.000Z";

test("a fresh request stays Requested", () => {
  assert.equal(effectiveStatus("Requested", future, now), "Requested");
});

test("a request past its expiry becomes Expired", () => {
  assert.equal(effectiveStatus("Requested", past, now), "Expired");
});

test("expiry only applies to Requested", () => {
  assert.equal(effectiveStatus("Accepted", past, now), "Accepted");
  assert.equal(effectiveStatus("Declined", past, now), "Declined");
  assert.equal(effectiveStatus("Completed", past, now), "Completed");
});

test("missing or invalid expiry does not break the status", () => {
  assert.equal(effectiveStatus("Requested", null, now), "Requested");
  assert.equal(effectiveStatus("Requested", "not a date", now), "Requested");
});

test("only a pending request can be cancelled by the farmer", () => {
  assert.equal(canFarmerCancel("Requested"), true);
  assert.equal(canFarmerCancel("Accepted"), false);
  assert.equal(canFarmerCancel("Declined"), false);
  assert.equal(canFarmerCancel("Expired"), false);
});

test("only a pending request can be answered by the provider", () => {
  assert.equal(canProviderRespond("Requested"), true);
  assert.equal(canProviderRespond("Cancelled"), false);
  assert.equal(canProviderRespond("Completed"), false);
});

test("status labels and tones are stable", () => {
  assert.equal(statusLabel("Requested"), "Waiting for provider");
  assert.equal(statusLabel("Accepted"), "Accepted");
  assert.equal(statusTone("Accepted"), "ok");
  assert.equal(statusTone("Requested"), "warn");
  assert.equal(statusTone("Declined"), "error");
  assert.equal(statusTone("Expired"), "error");
});

test("isBookingStatus rejects unknown values", () => {
  assert.equal(isBookingStatus("Requested"), true);
  assert.equal(isBookingStatus("Cancelled"), true);
  assert.equal(isBookingStatus("Pending"), false);
  assert.equal(isBookingStatus(undefined), false);
});
