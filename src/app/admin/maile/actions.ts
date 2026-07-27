"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { sendEmail } from "@/lib/email/client";
import { getCurrentProfile } from "@/lib/session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const resendSchema = z.object({
  outboxId: z.string().uuid(),
});

export async function resendEmailAction(formData: FormData) {
  let type: "success" | "error" = "success";
  let message = "Wiadomość została ponownie wysłana.";

  try {
    const profile = await getCurrentProfile();
    if (!profile || profile.role !== "admin") {
      throw new Error("Brak uprawnień administratora.");
    }

    const parsed = resendSchema.safeParse({
      outboxId: formData.get("outboxId"),
    });
    if (!parsed.success) {
      throw new Error("Nieprawidłowy identyfikator wiadomości.");
    }

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      throw new Error("Brak konfiguracji Supabase.");
    }

    const { data: original, error } = await supabase
      .from("email_outbox")
      .select("*")
      .eq("id", parsed.data.outboxId)
      .single();

    if (error || !original) {
      throw new Error("Nie znaleziono wiadomości do ponownego wysłania.");
    }

    const result = await sendEmail({
      to: original.recipient_email,
      subject: original.subject,
      html: original.html_body,
      text: original.text_body ?? undefined,
      replyTo: original.reply_to ?? undefined,
      tags: Array.isArray(original.tags)
        ? (original.tags as { name: string; value: string }[])
        : undefined,
      headers:
        original.headers &&
        !Array.isArray(original.headers) &&
        typeof original.headers === "object"
          ? (original.headers as Record<string, string>)
          : undefined,
      messageKey: `manual-resend:${original.id}:${randomUUID()}`,
      messageType: original.message_type,
      recipientUserId: original.recipient_user_id,
      orderId: original.order_id,
      supportRequestId: original.support_request_id,
      expiresAt: original.expires_at,
    });

    if (result.error || result.skipped) {
      throw new Error(
        result.error ?? "Dostawca poczty nie przyjął wiadomości.",
      );
    }

    revalidatePath("/admin/maile");
    revalidatePath("/admin");
  } catch (error) {
    type = "error";
    message =
      error instanceof Error
        ? error.message
        : "Nie udało się ponownie wysłać wiadomości.";
  }

  redirect(
    `/admin/maile?type=${type}&message=${encodeURIComponent(message)}`,
  );
}
