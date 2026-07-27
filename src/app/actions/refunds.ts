"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/lib/session";
import { getStripeServerClient } from "@/lib/stripe";
import { reconcileStripeRefund } from "@/lib/stripe/refunds";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";

const refundSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.enum([
    "duplicate",
    "fraudulent",
    "requested_by_customer",
    "other",
  ]),
  note: z.string().trim().max(500).optional().default(""),
});

async function ensureAdmin() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Brak autoryzacji");
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Brak Supabase");
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "admin") throw new Error("Brak uprawnień admina");
}

export type RefundOrderState =
  | { status: "idle" }
  | { status: "ok"; message: string }
  | { status: "error"; message: string };

export async function refundOrderAction(
  _prev: RefundOrderState,
  formData: FormData,
): Promise<RefundOrderState> {
  try {
    await ensureAdmin();
  } catch (error) {
    return { status: "error", message: (error as Error).message };
  }

  const parsed = refundSchema.safeParse({
    orderId: formData.get("orderId"),
    reason: formData.get("reason") ?? "requested_by_customer",
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Niepoprawne dane.",
    };
  }

  const supabase = createSupabaseAdminClient();
  const stripe = getStripeServerClient();
  if (!supabase) return { status: "error", message: "Brak Supabase admin." };
  if (!stripe) return { status: "error", message: "Brak konfiguracji Stripe." };

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("id, status, stripe_payment_intent_id")
    .eq("id", parsed.data.orderId)
    .maybeSingle();
  if (orderError || !order) {
    return { status: "error", message: "Nie znaleziono zamówienia." };
  }
  if (order.status === "refunded") {
    return {
      status: "error",
      message: "To zamówienie ma już zarejestrowany pełny refund.",
    };
  }
  if (!order.stripe_payment_intent_id) {
    return {
      status: "error",
      message:
        "Zamówienie nie ma PaymentIntent w Stripe — refund wykonaj ręcznie.",
    };
  }

  let stripeRefund: Awaited<ReturnType<typeof stripe.refunds.create>>;
  try {
    stripeRefund = await stripe.refunds.create({
      payment_intent: order.stripe_payment_intent_id,
      reason:
        parsed.data.reason === "other"
          ? undefined
          : (parsed.data.reason as
              | "duplicate"
              | "fraudulent"
              | "requested_by_customer"),
      metadata: {
        order_id: order.id,
        admin_note: parsed.data.note.slice(0, 200),
      },
    });
  } catch (error) {
    return {
      status: "error",
      message: `Stripe odrzucił refund: ${(error as Error).message}`,
    };
  }

  try {
    const reconciliation = await reconcileStripeRefund(stripeRefund);
    if (reconciliation.state === "pending") {
      revalidatePath("/admin/zamowienia");
      return {
        status: "ok",
        message:
          "Stripe przyjął refund. Dostęp zostanie odebrany automatycznie, gdy zwrot uzyska status succeeded.",
      };
    }
    if (reconciliation.state === "unmatched") {
      throw new Error("Nie znaleziono lokalnego zamówienia dla refundu.");
    }
  } catch (error) {
    console.error("[admin-refund] local reconciliation failed", {
      orderId: order.id,
      refundId: stripeRefund.id,
      error: error instanceof Error ? error.message : String(error),
    });
    return {
      status: "error",
      message:
        "Refund w Stripe został przyjęty, ale lokalna synchronizacja czeka na ponowienie webhooka.",
    };
  }

  revalidatePath("/admin/zamowienia");
  revalidatePath("/biblioteka");
  return {
    status: "ok",
    message:
      "Refund wykonany. Dostęp do produktów z tego zamówienia został automatycznie odebrany.",
  };
}
