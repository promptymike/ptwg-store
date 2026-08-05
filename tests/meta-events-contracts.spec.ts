import { expect, test } from "@playwright/test";

import { buildMetaFunnelEvent } from "../src/lib/meta-events";

test("Meta receives a product view with catalog-friendly product data", () => {
  expect(
    buildMetaFunnelEvent("view_product", {
      product_id: "planner-finance",
      product_name: "Planer Finansów",
      category: "Finanse",
      price: 69,
      currency: "PLN",
    }),
  ).toEqual({
    eventName: "ViewContent",
    parameters: {
      content_ids: ["planner-finance"],
      content_name: "Planer Finansów",
      content_category: "Finanse",
      content_type: "product",
      contents: [{ id: "planner-finance", quantity: 1, item_price: 69 }],
      currency: "PLN",
      value: 69,
      num_items: 1,
    },
  });
});

test("Meta receives cart and checkout events with value and item quantities", () => {
  expect(
    buildMetaFunnelEvent("add_to_cart", {
      product_id: "planner-finance",
      product_name: "Planer Finansów",
      price: 69,
      quantity: 2,
    }),
  ).toMatchObject({
    eventName: "AddToCart",
    parameters: { value: 69, currency: "PLN", num_items: 2 },
  });

  expect(
    buildMetaFunnelEvent("begin_checkout", {
      order_total: 138,
      currency: "PLN",
      items: [
        {
          product_id: "planner-finance",
          product_name: "Planer Finansów",
          price: 69,
          quantity: 2,
        },
      ],
    }),
  ).toEqual({
    eventName: "InitiateCheckout",
    parameters: {
      content_ids: ["planner-finance"],
      content_name: "Planer Finansów",
      content_type: "product",
      contents: [{ id: "planner-finance", quantity: 2, item_price: 69 }],
      currency: "PLN",
      value: 138,
      num_items: 2,
    },
  });
});

test("Purchase stays on the confirmed-order implementation to avoid duplicates", () => {
  expect(buildMetaFunnelEvent("purchase", { order_id: "order-123" })).toBeNull();
});
