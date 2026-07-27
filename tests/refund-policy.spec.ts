import { expect, test } from "@playwright/test";

import {
  getRevocableProductIds,
  isFullyRefunded,
  toStoredCurrencyAmount,
} from "../src/lib/stripe/refund-policy";

test("full and cumulative refunds revoke access, partial refunds do not", () => {
  expect(isFullyRefunded(3315, 3315)).toBe(true);
  expect(isFullyRefunded(3315, 4000)).toBe(true);
  expect(isFullyRefunded(3315, 1000)).toBe(false);
  expect(isFullyRefunded(0, 0)).toBe(false);
});

test("refund amounts use the existing whole-currency database convention", () => {
  expect(toStoredCurrencyAmount(3315)).toBe(33);
  expect(toStoredCurrencyAmount(3350)).toBe(34);
  expect(toStoredCurrencyAmount(-100)).toBe(0);
});

test("another paid entitlement preserves access to the same product", () => {
  expect(
    getRevocableProductIds(
      ["product-a", "product-b", "product-a"],
      ["product-b"],
    ),
  ).toEqual(["product-a"]);
});
