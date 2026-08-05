import { expect, test } from "@playwright/test";

import {
  GOOGLE_ADS_ID,
  GOOGLE_ADS_PURCHASE_SEND_TO,
  sendGoogleAdsPurchase,
} from "../src/lib/google-ads";

test("Google Ads purchase uses the configured conversion label and real order data", () => {
  const calls: unknown[][] = [];

  sendGoogleAdsPurchase((...args: unknown[]) => calls.push(args), {
    orderId: "order-123",
    value: 58.65,
  });

  expect(GOOGLE_ADS_ID).toBe("AW-18362562520");
  expect(GOOGLE_ADS_PURCHASE_SEND_TO).toBe(
    "AW-18362562520/VYwECLyG6NkcENjv-bNE",
  );
  expect(calls).toEqual([
    [
      "event",
      "conversion",
      {
        send_to: "AW-18362562520/VYwECLyG6NkcENjv-bNE",
        value: 58.65,
        currency: "PLN",
        transaction_id: "order-123",
      },
    ],
  ]);
});
