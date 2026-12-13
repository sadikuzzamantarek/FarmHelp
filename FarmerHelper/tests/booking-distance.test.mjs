import assert from "node:assert/strict";
import test from "node:test";

import { distanceLabel, normalizeDistanceKind } from "../utils/bookingStatus.ts";

test("distance labels say when the value came from the road network", () => {
  assert.equal(distanceLabel(3.84, "road"), "3.8 km by road");
  assert.equal(distanceLabel(3.84, "haversine"), "3.8 km");
});

test("distance labels tolerate old rows without a kind", () => {
  assert.equal(distanceLabel(1.2, null), "1.2 km");
  assert.equal(distanceLabel(1.2, undefined), "1.2 km");
  assert.equal(distanceLabel(1.2, "unknown"), "1.2 km");
});

test("distance labels fall back to a dash when there is no distance", () => {
  assert.equal(distanceLabel(null, "road"), "—");
  assert.equal(distanceLabel(undefined, null), "—");
  assert.equal(distanceLabel(Number.NaN, "road"), "—");
});

test("distance kinds are normalised before they reach the database", () => {
  assert.equal(normalizeDistanceKind("road"), "road");
  assert.equal(normalizeDistanceKind("haversine"), "haversine");
  assert.equal(normalizeDistanceKind("json-server"), "haversine");
  assert.equal(normalizeDistanceKind(null), null);
  assert.equal(normalizeDistanceKind(undefined), null);
});
