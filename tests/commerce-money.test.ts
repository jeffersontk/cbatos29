import assert from "node:assert/strict";
import test from "node:test";
import { priceToCents } from "../src/lib/commerce/money";
test("prices use integer cents and accept Brazilian or decimal input without rounding", () => {
  assert.equal(priceToCents("12,90"), 1290);
  assert.equal(priceToCents("12.9"), 1290);
  assert.equal(priceToCents("0"), 0);
  assert.equal(priceToCents("15"), 1500);
  for (const value of ["-1", "1e3", "0.001", "1,2,3", "", "NaN", "999999999999999999999"]) assert.equal(priceToCents(value), null, value);
});
