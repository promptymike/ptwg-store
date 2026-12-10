import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const supabase = createSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 });

  const [profile, orders, library, newsletter, support] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("library_items")
      .select("id, product_id, order_id, created_at, download_count, last_downloaded_at")
      .eq("user_id", user.id),
    user.email
      ? supabase
          .from("newsletter_subscribers")
          .select("email, source, consent, consented_at, consent_version, unsubscribed_at, created_at")
          .eq("email", user.email.toLowerCase())
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("support_requests")
      .select("ticket_number, topic, order_ref, message, status, created_at, updated_at")
      .eq("user_id", user.id),
  ]);

  if ([profile, orders, library, newsletter, support].some((result) => result.error)) {
    return NextResponse.json(
      { ok: false, message: "Nie udało się przygotować kompletnego eksportu. Spróbuj ponownie." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const body = JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      account: { id: user.id, email: user.email, createdAt: user.created_at },
      profile: profile.data,
      orders: orders.data ?? [],
      library: library.data ?? [],
      newsletter: newsletter.data,
      supportRequests: support.data ?? [],
    },
    null,
    2,
  );
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="templify-dane-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
