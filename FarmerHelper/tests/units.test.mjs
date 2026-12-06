import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_DECIMALS_PER_BIGHA,
  formatArea,
  fromAcres,
  isAreaUnit,
  isValidArea,
  toAcres,
} from "../utils/units.ts";

test("100 decimal equals one acre", () => {
  assert.equal(toAcres(100, "decimal"), 1);
});

test("bigha uses the configurable decimal value", () => {
  assert.equal(toAcres(1, "bigha"), DEFAULT_DECIMALS_PER_BIGHA / 100);
  assert.equal(toAcres(1, "bigha", 20), 0.2);
  assert.equal(toAcres(2, "bigha", 33), 0.66);
});

test("hectare converts to acres", () => {
  assert.ok(Math.abs(toAcres(1, "hectare") - 2.4710538) < 1e-6);
  assert.ok(Math.abs(fromAcres(2.471053814671653, "hectare") - 1) < 1e-9);
});

test("acres are the identity unit", () => {
  assert.equal(toAcres(3.5, "acre"), 3.5);
  assert.equal(fromAcres(3.5, "acre"), 3.5);
});

test("decimal <-> acre round trip", () => {
  assert.equal(fromAcres(1, "decimal"), 100);
  assert.equal(toAcres(fromAcres(0.42, "decimal"), "decimal"), 0.42);
});

test("invalid values are rejected", () => {
  assert.throws(() => toAcres(0, "acre"), RangeError);
  assert.throws(() => toAcres(-5, "acre"), RangeError);
  assert.throws(() => toAcres(Number.NaN, "acre"), RangeError);
  assert.throws(() => fromAcres(0, "acre"), RangeError);
  assert.throws(() => toAcres(1, "kanal"), TypeError);
  assert.throws(() => toAcres(1, "bigha", 0), RangeError);
});

test("isValidArea accepts only finite positive numbers", () => {
  assert.equal(isValidArea(1), true);
  assert.equal(isValidArea(0.5), true);
  assert.equal(isValidArea(0), false);
  assert.equal(isValidArea(-1), false);
  assert.equal(isValidArea("2"), false);
  assert.equal(isValidArea(undefined), false);
  assert.equal(isValidArea(Number.POSITIVE_INFINITY), false);
});

test("isAreaUnit guards the display unit", () => {
  assert.equal(isAreaUnit("acre"), true);
  assert.equal(isAreaUnit("bigha"), true);
  assert.equal(isAreaUnit("kanal"), false);
  assert.equal(isAreaUnit(null), false);
});

test("formatArea renders the preferred unit", () => {
  assert.equal(formatArea(1, "acre"), "1 acres");
  assert.equal(formatArea(0.5, "decimal"), "50 decimal");
  assert.equal(formatArea(1, "bigha", 33), "3.03 bigha");
  assert.equal(formatArea(0, "acre"), "0 acres");
  assert.equal(formatArea(Number.NaN, "acre"), "—");
});
