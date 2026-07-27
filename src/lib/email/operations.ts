import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database.types";

const ATTENTION_STATUSES = new Set([
  "failed",
  "delayed",
  "bounced",
  "complained",
  "suppressed",
  "cancelled",
]);

const CRITICAL_MESSAGE_TYPES = new Set([
  "order-confirmation",
  "gift-purchaser",
  "gift-recipient",
  "payment-failed",
  "refund-confirmation",
]);

export type EmailOperation = Pick<
  Tables<"email_outbox">,
  | "id"
  | "message_type"
  | "recipient_email"
  | "subject"
  | "status"
  | "attempts"
  | "max_attempts"
  | "last_error"
  | "created_at"
  | "sent_at"
  | "delivered_at"
  | "order_id"
  | "support_request_id"
>;

export function emailNeedsAttention(
  message: Pick<EmailOperation, "status" | "sent_at" | "created_at">,
  now = Date.now(),
) {
  if (ATTENTION_STATUSES.has(message.status)) return true;

  if (message.status === "sent") {
    const sentAt = new Date(message.sent_at ?? message.created_at).getTime();
    return Number.isFinite(sentAt) && sentAt < now - 30 * 60_000;
  }

  return false;
}

export function isCriticalCustomerEmail(messageType: string) {
  return CRITICAL_MESSAGE_TYPES.has(messageType);
}

export async function getEmailOperationsSnapshot(limit = 200) {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return {
      messages: [] as EmailOperation[],
      attentionCount: 0,
      criticalAttentionCount: 0,
      error: "Brak konfiguracji Supabase.",
    };
  }

  const { data, error } = await supabase
    .from("email_outbox")
    .select(
      "id, message_type, recipient_email, subject, status, attempts, max_attempts, last_error, created_at, sent_at, delivered_at, order_id, support_request_id",
    )
    .order("created_at", { ascending: false })
    .limit(Math.max(1, Math.min(limit, 500)));

  if (error) {
    return {
      messages: [] as EmailOperation[],
      attentionCount: 0,
      criticalAttentionCount: 0,
      error: error.message,
    };
  }

  const messages = (data ?? []) as EmailOperation[];
  const attention = messages.filter((message) => emailNeedsAttention(message));

  return {
    messages,
    attentionCount: attention.length,
    criticalAttentionCount: attention.filter((message) =>
      isCriticalCustomerEmail(message.message_type),
    ).length,
    error: null,
  };
}
