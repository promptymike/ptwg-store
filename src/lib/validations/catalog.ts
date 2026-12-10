import { z } from "zod";

import { readCampaignParams } from "@/lib/campaign-params";

export const attributionSchema = z.unknown().transform((value) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const fields = value as Record<string, unknown>;
  const optionalText = (key: string) => {
    const text = fields[key];
    return typeof text === "string" ? text.trim().slice(0, 300) || undefined : undefined;
  };

  return {
    ...readCampaignParams((key) => fields[key]),
    referrer: optionalText("referrer"),
    landing_page: optionalText("landing_page"),
  };
});

export const checkoutSchema = z.object({
  email: z.email("Podaj poprawny e-mail do potwierdzenia."),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1),
      }),
    )
    .min(1, "Koszyk nie może być pusty."),
  promoCode: z.string().trim().max(40).optional(),
  orderBumpProductId: z.string().trim().min(1).optional(),
  giftCode: z.string().trim().max(40).optional(),
  digitalDeliveryConsent: z.literal(true, {
    error: "Potwierdź natychmiastowe dostarczenie treści cyfrowych.",
  }),
  affiliateRef: z
    .string()
    .trim()
    .toUpperCase()
    .max(40)
    .regex(/^[A-Z0-9_-]+$/)
    .optional()
    .or(z.literal("")),
  attribution: attributionSchema.optional(),
});
