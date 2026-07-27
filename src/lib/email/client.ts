import "server-only";

import { createHash } from "node:crypto";

import { Resend } from "resend";

import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { Json, TablesInsert } from "@/types/database.types";

let cached: Resend | null = null;

export function getResendClient(): Resend | null {
  if (!env.resendApiKey) {
    return null;
  }
  if (!cached) {
    cached = new Resend(env.resendApiKey);
  }
  return cached;
}

export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  tags?: { name: string; value: string }[];
  headers?: Record<string, string>;
  /**
   * Stable business key, for example `order-confirmation:<order id>`.
   * Required for durable retries and duplicate protection.
   */
  messageKey?: string;
  messageType?: string;
  recipientUserId?: string | null;
  orderId?: string | null;
  supportRequestId?: string | null;
  expiresAt?: string | null;
};

export type SendEmailResult = {
  skipped: boolean;
  queued: boolean;
  id: string | null;
  outboxId: string | null;
  error?: string;
};

const RETRYABLE_STATUSES = ["pending", "failed", "delayed"] as const;
const TERMINAL_FAILURE_STATUSES = [
  "bounced",
  "complained",
  "suppressed",
  "cancelled",
] as const;

function recipientDigest(email: string) {
  return createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex")
    .slice(0, 12);
}

function normalizedMessageKey(input: SendEmailInput) {
  const key = input.messageKey?.trim();
  if (!key) return null;
  return key.replace(/[^a-zA-Z0-9:._-]/g, "_").slice(0, 240);
}

function nextAttemptAt(attempt: number) {
  const delayMinutes = Math.min(360, 5 * 2 ** Math.max(0, attempt - 1));
  return new Date(Date.now() + delayMinutes * 60_000).toISOString();
}

function providerErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message.slice(0, 1_000);
  return String(error).slice(0, 1_000);
}

async function deliverDirect(
  input: SendEmailInput,
  idempotencyKey?: string,
): Promise<SendEmailResult> {
  const client = getResendClient();
  const digest = recipientDigest(input.to);

  if (!client) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "email_provider_unavailable",
        messageType: input.messageType ?? null,
        recipientDigest: digest,
      }),
    );
    return {
      skipped: true,
      queued: false,
      id: null,
      outboxId: null,
      error: "RESEND_API_KEY is not configured.",
    };
  }

  try {
    const result = await client.emails.send(
      {
        from: env.resendFromAddress,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
        replyTo: input.replyTo ?? env.resendReplyTo,
        tags: input.tags,
        headers: input.headers,
      },
      idempotencyKey ? { idempotencyKey } : undefined,
    );

    if (result.error) {
      const error = result.error.message.slice(0, 1_000);
      console.error(
        JSON.stringify({
          level: "error",
          message: "email_provider_send_failed",
          messageType: input.messageType ?? null,
          recipientDigest: digest,
          error,
        }),
      );
      return {
        skipped: false,
        queued: false,
        id: null,
        outboxId: null,
        error,
      };
    }

    return {
      skipped: false,
      queued: false,
      id: result.data?.id ?? null,
      outboxId: null,
    };
  } catch (error) {
    return {
      skipped: false,
      queued: false,
      id: null,
      outboxId: null,
      error: providerErrorMessage(error),
    };
  }
}

export async function deliverOutboxMessage(
  outboxId: string,
): Promise<SendEmailResult> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return {
      skipped: true,
      queued: true,
      id: null,
      outboxId,
      error: "Supabase service client is unavailable.",
    };
  }

  const { data: existing, error: readError } = await supabase
    .from("email_outbox")
    .select("*")
    .eq("id", outboxId)
    .maybeSingle();

  if (readError || !existing) {
    return {
      skipped: true,
      queued: true,
      id: null,
      outboxId,
      error: readError?.message ?? "Outbox message does not exist.",
    };
  }

  if (existing.status === "sent" || existing.status === "delivered") {
    return {
      skipped: false,
      queued: true,
      id: existing.resend_email_id,
      outboxId,
    };
  }

  if (
    TERMINAL_FAILURE_STATUSES.includes(
      existing.status as (typeof TERMINAL_FAILURE_STATUSES)[number],
    )
  ) {
    return {
      skipped: true,
      queued: true,
      id: existing.resend_email_id,
      outboxId,
      error: `Message is terminal: ${existing.status}.`,
    };
  }

  if (
    existing.expires_at &&
    new Date(existing.expires_at).getTime() <= Date.now()
  ) {
    await supabase
      .from("email_outbox")
      .update({
        status: "cancelled",
        last_error: "Message expired before delivery.",
      })
      .eq("id", outboxId);
    return {
      skipped: true,
      queued: true,
      id: null,
      outboxId,
      error: "Message expired before delivery.",
    };
  }

  if (existing.attempts >= existing.max_attempts) {
    await supabase
      .from("email_outbox")
      .update({
        status: "cancelled",
        last_error: existing.last_error ?? "Maximum delivery attempts reached.",
      })
      .eq("id", outboxId);
    return {
      skipped: true,
      queued: true,
      id: existing.resend_email_id,
      outboxId,
      error: "Maximum delivery attempts reached.",
    };
  }

  const attempt = existing.attempts + 1;
  const claimedAt = new Date().toISOString();
  const { data: claimed, error: claimError } = await supabase
    .from("email_outbox")
    .update({
      status: "sending",
      attempts: attempt,
      last_attempt_at: claimedAt,
      last_error: null,
    })
    .eq("id", outboxId)
    .in("status", [...RETRYABLE_STATUSES])
    .select("*")
    .maybeSingle();

  if (claimError || !claimed) {
    return {
      skipped: true,
      queued: true,
      id: existing.resend_email_id,
      outboxId,
      error: claimError?.message ?? "Message is already being processed.",
    };
  }

  const result = await deliverDirect(
    {
      to: claimed.recipient_email,
      subject: claimed.subject,
      html: claimed.html_body,
      text: claimed.text_body ?? undefined,
      replyTo: claimed.reply_to ?? undefined,
      tags: Array.isArray(claimed.tags)
        ? (claimed.tags as { name: string; value: string }[])
        : undefined,
      headers:
        claimed.headers &&
        !Array.isArray(claimed.headers) &&
        typeof claimed.headers === "object"
          ? (claimed.headers as Record<string, string>)
          : undefined,
      messageType: claimed.message_type,
    },
    claimed.message_key,
  );

  if (result.error || result.skipped) {
    await supabase
      .from("email_outbox")
      .update({
        status: "failed",
        last_error: result.error ?? "Provider skipped the message.",
        next_attempt_at: nextAttemptAt(attempt),
      })
      .eq("id", outboxId);

    return {
      ...result,
      queued: true,
      outboxId,
    };
  }

  await supabase
    .from("email_outbox")
    .update({
      status: "sent",
      resend_email_id: result.id,
      sent_at: new Date().toISOString(),
      provider_event_at: new Date().toISOString(),
      last_error: null,
    })
    .eq("id", outboxId);

  return {
    ...result,
    queued: true,
    outboxId,
  };
}

export async function sendEmail(
  input: SendEmailInput,
): Promise<SendEmailResult> {
  const messageKey = normalizedMessageKey(input);
  const supabase = createSupabaseAdminClient();

  if (!messageKey || !supabase) {
    return deliverDirect(input, messageKey ?? undefined);
  }

  const insert: TablesInsert<"email_outbox"> = {
    message_key: messageKey,
    message_type: input.messageType ?? "transactional",
    recipient_email: input.to.trim().toLowerCase(),
    recipient_user_id: input.recipientUserId ?? null,
    order_id: input.orderId ?? null,
    support_request_id: input.supportRequestId ?? null,
    subject: input.subject,
    html_body: input.html,
    text_body: input.text ?? null,
    reply_to: input.replyTo ?? env.resendReplyTo,
    tags: (input.tags ?? []) as Json,
    headers: (input.headers ?? {}) as Json,
    expires_at: input.expiresAt ?? null,
  };

  const { error: insertError } = await supabase
    .from("email_outbox")
    .upsert(insert, {
      onConflict: "message_key",
      ignoreDuplicates: true,
    });

  if (insertError) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "email_outbox_enqueue_failed",
        messageType: insert.message_type,
        recipientDigest: recipientDigest(input.to),
        error: insertError.message,
      }),
    );
    return deliverDirect(input, messageKey);
  }

  const { data: queued, error: queuedError } = await supabase
    .from("email_outbox")
    .select("*")
    .eq("message_key", messageKey)
    .single();

  if (queuedError || !queued) {
    return {
      skipped: true,
      queued: true,
      id: null,
      outboxId: null,
      error: queuedError?.message ?? "Queued message could not be read.",
    };
  }

  return deliverOutboxMessage(queued.id);
}

export async function retryDueEmails(limit = 50) {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return { processed: 0, sent: 0, failed: 0, skipped: true };
  }

  const staleBefore = new Date(Date.now() - 15 * 60_000).toISOString();
  await supabase
    .from("email_outbox")
    .update({
      status: "failed",
      last_error: "Recovered a stale sending lock.",
      next_attempt_at: new Date().toISOString(),
    })
    .eq("status", "sending")
    .lt("last_attempt_at", staleBefore);

  const { data, error } = await supabase
    .from("email_outbox")
    .select("id")
    .in("status", [...RETRYABLE_STATUSES])
    .lte("next_attempt_at", new Date().toISOString())
    .order("next_attempt_at", { ascending: true })
    .limit(Math.max(1, Math.min(limit, 100)));

  if (error) {
    throw new Error(`Nie udało się odczytać kolejki e-mail: ${error.message}`);
  }

  let sent = 0;
  let failed = 0;
  for (const row of data ?? []) {
    const result = await deliverOutboxMessage(row.id);
    if (!result.skipped && !result.error) sent += 1;
    else failed += 1;
  }

  return {
    processed: data?.length ?? 0,
    sent,
    failed,
    skipped: false,
  };
}
