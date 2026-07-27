import { NextResponse } from "next/server";
import type { WebhookEventPayload } from "resend";

import { getResendClient, sendEmail } from "@/lib/email/client";
import {
  inboundPlainText,
  inboundTicketNumber,
  isAutomatedInbound,
  isSupportRecipient,
  mailboxAddress,
  mailboxDisplayName,
} from "@/lib/email/inbound";
import { renderSupportAckEmail } from "@/lib/email/support-templates";
import { env } from "@/lib/env";
import { buildSupportTrackingUrl } from "@/lib/support/tracking";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DeliveryStatus =
  | "sent"
  | "delivered"
  | "delayed"
  | "failed"
  | "bounced"
  | "complained"
  | "suppressed";

const STATUS_BY_EVENT: Partial<
  Record<WebhookEventPayload["type"], DeliveryStatus>
> = {
  "email.sent": "sent",
  "email.delivered": "delivered",
  "email.delivery_delayed": "delayed",
  "email.failed": "failed",
  "email.bounced": "bounced",
  "email.complained": "complained",
  "email.suppressed": "suppressed",
};

function eventError(event: WebhookEventPayload) {
  if (event.type === "email.failed") return event.data.failed.reason;
  if (event.type === "email.bounced") return event.data.bounce.message;
  if (event.type === "email.suppressed") return event.data.suppressed.message;
  if (event.type === "email.complained") return "Recipient reported spam.";
  if (event.type === "email.delivery_delayed") return "Delivery delayed.";
  return null;
}

async function handleReceivedEmail(
  event: Extract<WebhookEventPayload, { type: "email.received" }>,
  providerEventId: string,
) {
  const client = getResendClient();
  const supabase = createSupabaseAdminClient();
  if (!client || !supabase) throw new Error("Inbound email is not configured.");

  const receivedResult = await client.emails.receiving.get(event.data.email_id);
  if (receivedResult.error || !receivedResult.data) {
    throw new Error(
      receivedResult.error?.message ?? "Received email could not be loaded.",
    );
  }

  const received = receivedResult.data;
  const senderEmail = mailboxAddress(received.from);
  const senderName = mailboxDisplayName(received.from);
  const recipients = [...received.to, ...received.received_for];
  const body = inboundPlainText(received.text, received.html);
  const baseRow = {
    provider_event_id: providerEventId,
    resend_email_id: received.id,
    message_id: received.message_id,
    sender_email: senderEmail,
    sender_name: senderName,
    recipients,
    subject: received.subject ?? "",
    text_body: received.text,
    html_body: received.html,
    headers: (received.headers ?? {}) as Json,
    attachments: received.attachments as unknown as Json,
    updated_at: new Date().toISOString(),
  };

  const { error: insertError } = await supabase
    .from("inbound_emails")
    .upsert(baseRow, {
      onConflict: "resend_email_id",
      ignoreDuplicates: true,
    });
  if (insertError) throw new Error(insertError.message);

  const { data: inbound, error: inboundReadError } = await supabase
    .from("inbound_emails")
    .select("id, processing_status, support_request_id")
    .eq("resend_email_id", received.id)
    .single();
  if (inboundReadError || !inbound) {
    throw new Error(inboundReadError?.message ?? "Inbound row is unavailable.");
  }
  if (
    inbound.processing_status === "processed" ||
    inbound.processing_status === "ignored"
  ) {
    return { duplicate: true, supportRequestId: inbound.support_request_id };
  }

  if (
    !isSupportRecipient(recipients) ||
    isAutomatedInbound(received.from, received.headers)
  ) {
    await supabase
      .from("inbound_emails")
      .update({
        processing_status: "ignored",
        processed_at: new Date().toISOString(),
        processing_error: !isSupportRecipient(recipients)
          ? "Recipient is not the support mailbox."
          : "Automated or internal sender.",
        updated_at: new Date().toISOString(),
      })
      .eq("id", inbound.id);
    return { ignored: true, supportRequestId: null };
  }

  let request:
    | {
        id: string;
        ticket_number: string;
        public_token: string;
        name: string;
        email: string;
      }
    | null = null;
  const ticketNumber = inboundTicketNumber(received.subject ?? "");

  if (ticketNumber) {
    const { data } = await supabase
      .from("support_requests")
      .select("id, ticket_number, public_token, name, email")
      .eq("ticket_number", ticketNumber)
      .ilike("email", senderEmail)
      .maybeSingle();
    request = data;
  }

  let isNewRequest = false;
  if (request) {
    const now = new Date().toISOString();
    const eventBody =
      body ||
      (received.attachments.length > 0
        ? "Klient przesłał wiadomość zawierającą wyłącznie załączniki."
        : "Klient przesłał pustą wiadomość.");
    const { error: supportEventError } = await supabase
      .from("support_request_events")
      .insert({
        request_id: request.id,
        author: "customer",
        kind: "message",
        body: eventBody,
      });
    if (supportEventError) throw new Error(supportEventError.message);

    const { error: updateError } = await supabase
      .from("support_requests")
      .update({
        status: "in_progress",
        handled_at: null,
        updated_at: now,
      })
      .eq("id", request.id);
    if (updateError) throw new Error(updateError.message);
  } else {
    const message =
      body ||
      (received.attachments.length > 0
        ? "Wiadomość zawiera wyłącznie załączniki."
        : "Wiadomość bez treści.");
    const { data, error } = await supabase
      .from("support_requests")
      .insert({
        name: senderName,
        email: senderEmail,
        topic: "inne",
        message,
      })
      .select("id, ticket_number, public_token, name, email")
      .single();
    if (error || !data) {
      throw new Error(error?.message ?? "Support request could not be created.");
    }
    request = data;
    isNewRequest = true;
  }

  const { error: completedError } = await supabase
    .from("inbound_emails")
    .update({
      support_request_id: request.id,
      processing_status: "processed",
      processing_error: null,
      processed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", inbound.id);
  if (completedError) throw new Error(completedError.message);

  if (isNewRequest) {
    const trackingUrl = buildSupportTrackingUrl(request.public_token);
    const acknowledgement = renderSupportAckEmail({
      name: request.name,
      email: request.email,
      topic: "inne",
      message: body || "Wiadomość z załącznikami.",
      ticketNumber: request.ticket_number,
      trackingUrl,
    });
    await sendEmail({
      to: request.email,
      subject: acknowledgement.subject,
      html: acknowledgement.html,
      text: acknowledgement.text,
      tags: [{ name: "type", value: "inbound-support-ack" }],
      messageKey: `inbound-support-ack:${received.id}`,
      messageType: "inbound-support-ack",
      supportRequestId: request.id,
    });
  }

  return { supportRequestId: request.id, isNewRequest };
}

export async function POST(request: Request) {
  const client = getResendClient();
  if (!client || !env.resendWebhookSecret) {
    return NextResponse.json(
      { ok: false, error: "webhook_not_configured" },
      { status: 503 },
    );
  }

  const id = request.headers.get("svix-id");
  const timestamp = request.headers.get("svix-timestamp");
  const signature = request.headers.get("svix-signature");
  if (!id || !timestamp || !signature) {
    return NextResponse.json(
      { ok: false, error: "missing_signature" },
      { status: 400 },
    );
  }

  const payload = await request.text();
  let event: WebhookEventPayload;
  try {
    event = client.webhooks.verify({
      payload,
      headers: { id, timestamp, signature },
      webhookSecret: env.resendWebhookSecret,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_signature" },
      { status: 400 },
    );
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "database_unavailable" },
      { status: 503 },
    );
  }

  const emailId = "email_id" in event.data ? event.data.email_id : null;
  const { error: eventInsertError } = await supabase
    .from("email_webhook_events")
    .insert({
      provider_event_id: id,
      event_type: event.type,
      resend_email_id: emailId,
      payload: event as unknown as Json,
    });

  if (eventInsertError?.code === "23505" && event.type !== "email.received") {
    return NextResponse.json({ ok: true, duplicate: true });
  }
  if (eventInsertError && eventInsertError.code !== "23505") {
    console.error(
      JSON.stringify({
        level: "error",
        message: "resend_webhook_event_store_failed",
        eventType: event.type,
        error: eventInsertError.message,
      }),
    );
    return NextResponse.json(
      { ok: false, error: "event_store_failed" },
      { status: 500 },
    );
  }

  if (event.type === "email.received") {
    try {
      const result = await handleReceivedEmail(event, id);
      return NextResponse.json({ ok: true, received: result });
    } catch (error) {
      console.error(
        JSON.stringify({
          level: "error",
          message: "resend_inbound_processing_failed",
          emailId: event.data.email_id,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      await supabase
        .from("inbound_emails")
        .update({
          processing_status: "failed",
          processing_error:
            error instanceof Error ? error.message.slice(0, 1_000) : String(error),
          updated_at: new Date().toISOString(),
        })
        .eq("resend_email_id", event.data.email_id);
      return NextResponse.json(
        { ok: false, error: "inbound_processing_failed" },
        { status: 500 },
      );
    }
  }

  const status = STATUS_BY_EVENT[event.type];
  if (!emailId || !status) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  // `event.data.created_at` is the email creation time and is identical for
  // sent/delivered events. The top-level timestamp is the event occurrence
  // time, so it can safely order provider callbacks.
  const occurredAt = event.created_at;

  const update = {
    status,
    provider_event_at: occurredAt,
    delivered_at: status === "delivered" ? occurredAt : undefined,
    last_error: eventError(event),
    next_attempt_at:
      status === "delayed" || status === "failed"
        ? new Date(Date.now() + 15 * 60_000).toISOString()
        : undefined,
  };

  const { data: updated, error: updateError } = await supabase
    .from("email_outbox")
    .update(update)
    .eq("resend_email_id", emailId)
    // Keep the ordering check in the UPDATE itself. Separate read/update calls
    // race when `email.sent` and `email.delivered` arrive concurrently.
    .or(
      `provider_event_at.is.null,provider_event_at.lte.${occurredAt}`,
    )
    .select("id")
    .maybeSingle();

  if (updateError) {
    return NextResponse.json(
      { ok: false, error: "outbox_update_failed" },
      { status: 500 },
    );
  }
  if (!updated) {
    return NextResponse.json({ ok: true, stale: true });
  }

  if (
    status === "bounced" ||
    status === "complained" ||
    status === "suppressed"
  ) {
    const recipients =
      "to" in event.data && Array.isArray(event.data.to)
        ? event.data.to.map((email) => email.trim().toLowerCase())
        : [];
    if (recipients.length > 0) {
      await supabase
        .from("newsletter_subscribers")
        .update({
          unsubscribed_at: occurredAt,
          updated_at: occurredAt,
        })
        .in("email", recipients);
    }
  }

  return NextResponse.json({ ok: true });
}
