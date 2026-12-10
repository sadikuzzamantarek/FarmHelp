import assert from "node:assert/strict";
import test from "node:test";

import {
  parseOptionalNumber,
  validateProviderForm,
} from "../utils/providerValidation.ts";

const valid = {
  name: "Karim Machinery",
  lat: 25.7439,
  lng: 89.2752,
  yearsExperience: 5,
  serviceRadiusKm: 15,
  price: 1500,
  minCharge: 500,
};

test("a complete form is valid", () => {
  assert.deepEqual(validateProviderForm(valid), []);
});

test("optional experience and minimum charge may be null", () => {
  assert.deepEqual(
    validateProviderForm({ ...valid, yearsExperience: null, minCharge: null }),
    [],
  );
});

test("business name is required", () => {
  const errors = validateProviderForm({ ...valid, name: " " });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /business name/i);
});

test("latitude outside the demo area is rejected", () => {
  const errors = validateProviderForm({ ...valid, lat: 10 });
  assert.ok(errors.some((error) => /outside the demo area/i.test(error)));
});

test("longitude outside the demo area is rejected", () => {
  const errors = validateProviderForm({ ...valid, lng: 100 });
  assert.ok(errors.some((error) => /outside the demo area/i.test(error)));
});

test("service radius must stay between 1 and 50 km", () => {
  assert.ok(
    validateProviderForm({ ...valid, serviceRadiusKm: 0 }).length > 0,
  );
  assert.ok(
    validateProviderForm({ ...valid, serviceRadiusKm: 51 }).length > 0,
  );
  assert.deepEqual(validateProviderForm({ ...valid, serviceRadiusKm: 50 }), []);
});

test("price must be greater than zero", () => {
  const errors = validateProviderForm({ ...valid, price: 0 });
  assert.ok(errors.some((error) => /price must be greater than zero/i.test(error)));
});

test("minimum charge cannot be negative", () => {
  const errors = validateProviderForm({ ...valid, minCharge: -1 });
  assert.ok(errors.some((error) => /minimum charge/i.test(error)));
});

test("years of experience must be between 0 and 80", () => {
  assert.ok(validateProviderForm({ ...valid, yearsExperience: 81 }).length > 0);
  assert.deepEqual(validateProviderForm({ ...valid, yearsExperience: 0 }), []);
});

test("parseOptionalNumber handles blank, decimal and invalid text", () => {
  assert.equal(parseOptionalNumber(""), null);
  assert.equal(parseOptionalNumber("   "), null);
  assert.equal(parseOptionalNumber("12.5"), 12.5);
  assert.equal(parseOptionalNumber("1,5"), 1.5);
  assert.equal(parseOptionalNumber("abc"), null);
});
