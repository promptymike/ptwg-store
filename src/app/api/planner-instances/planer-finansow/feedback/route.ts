import { z } from "zod";

import { getInteractivePlanner } from "@/data/interactive-planners";
import { commentLimit, surveyVersion } from "@/lib/planners/finance-owned/feedback";
import { consumeRateLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.strictObject({
  rating: z.number().int().min(1).max(3),
  comment: z.string().trim().max(commentLimit).optional(),
  survey_version: z.literal(surveyVersion),
});

export async function POST(request: Request) {
  const maxBytes = 4096;
  if (Number(request.headers.get("content-length")) > maxBytes) {
    return Response.json({ error: "Za długa wiadomość." }, { status: 413 });
  }
  const client = await createSupabaseServerClient();
  const user = (await client?.auth.getUser())?.data.user;
  if (!client || !user) return Response.json({ error: "Zaloguj się ponownie." }, { status: 401 });

  const limit = await consumeRateLimit("finance-feedback", user.id, { limit: 6, windowMs: 60_000 });
  if (!limit.allowed) return Response.json({ error: "Spróbuj ponownie za minutę." }, {
    status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) },
  });

  const planner = getInteractivePlanner("planer-finansow");
  const admin = createSupabaseAdminClient();
  const unavailable = () => Response.json({ error: "Nie udało się wysłać opinii. Spróbuj ponownie." }, { status: 503 });
  if (!planner || !admin) return unavailable();

  const { data: access, error: accessError } = await client.from("library_items")
    .select("id").eq("user_id", user.id).eq("product_id", planner.id).maybeSingle();
  if (accessError) return unavailable();
  if (!access) return Response.json({ error: "Brak dostępu do planera." }, { status: 403 });

  const body = await request.text();
  if (Buffer.byteLength(body) > maxBytes) return Response.json({ error: "Za długa wiadomość." }, { status: 413 });
  let input: unknown;
  try { input = JSON.parse(body); } catch { input = null; }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return Response.json({ error: "Sprawdź ocenę i długość komentarza." }, { status: 400 });

  // No direct client grants. Identity, product and survey are all controlled by the server.
  const { error } = await admin.from("planner_feedback").insert({
    user_id: user.id, product_id: planner.id, survey_version: surveyVersion,
    rating: parsed.data.rating, comment: parsed.data.comment || null,
  });
  if (error?.code === "23505") return Response.json({ alreadySent: true });
  if (error) return unavailable();
  return Response.json({ ok: true }, { status: 201 });
}
