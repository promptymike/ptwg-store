import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { PASSWORD_RECOVERY_COOKIE } from "@/lib/password-recovery";

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete(PASSWORD_RECOVERY_COOKIE);
  return NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
