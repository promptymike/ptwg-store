"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentProfile } from "@/lib/session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const feedbackReviewSchema = z.object({
  feedbackId: z.string().uuid(),
  status: z.enum(["new", "reviewing", "resolved", "rejected"]),
  adminNote: z.string().trim().max(4000).optional().default(""),
});

export async function reviewFeedbackAction(formData: FormData) {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") {
    throw new Error("Brak uprawnień administratora.");
  }

  const parsed = feedbackReviewSchema.safeParse({
    feedbackId: formData.get("feedbackId"),
    status: formData.get("status"),
    adminNote: formData.get("adminNote") ?? "",
  });

  if (!parsed.success) {
    throw new Error("Nieprawidłowe dane weryfikacji zgłoszenia.");
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    throw new Error("Brak konfiguracji Supabase.");
  }

  const { feedbackId, status, adminNote } = parsed.data;
  const reviewed = status === "resolved" || status === "rejected";
  const { error } = await admin
    .from("tester_feedback")
    .update({
      status,
      admin_note: adminNote || null,
      reviewed_at: reviewed ? new Date().toISOString() : null,
      reviewed_by: reviewed ? profile.id : null,
    })
    .eq("id", feedbackId);

  if (error) {
    throw new Error(`Nie udało się zapisać weryfikacji: ${error.message}`);
  }

  revalidatePath("/admin/feedback");
}
