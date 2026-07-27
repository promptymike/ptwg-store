import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const schema = z.object({
  fullName: z.string().trim().min(2).max(80),
});

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: "Podaj imię lub nazwę o długości 2–80 znaków." },
      { status: 400 },
    );
  }
  const supabase = createSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 });
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName })
    .eq("id", user.id);
  return error
    ? NextResponse.json({ ok: false, message: "Nie udało się zapisać profilu." }, { status: 500 })
    : NextResponse.json({ ok: true, message: "Dane profilu zostały zapisane." });
}
