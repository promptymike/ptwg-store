import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { env } from "@/lib/env";
import {
  isValidRecoveryTokenHash,
  PASSWORD_RECOVERY_COOKIE,
  PASSWORD_RECOVERY_MAX_AGE_SECONDS,
} from "@/lib/password-recovery";
import type { Database } from "@/types/database.types";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const failure = new URL("/reset-hasla/potwierdz", url.origin);
  failure.searchParams.set("error", "invalid_or_expired");

  if (
    type !== "recovery" ||
    !isValidRecoveryTokenHash(tokenHash) ||
    !env.supabaseUrl ||
    !env.supabasePublishableKey
  ) {
    return NextResponse.redirect(failure);
  }

  const success = NextResponse.redirect(new URL("/reset-hasla", url.origin));
  const supabase = createServerClient<Database>(
    env.supabaseUrl,
    env.supabasePublishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value, options } of cookiesToSet) {
            success.cookies.set({ name, value, ...options });
          }
        },
      },
    },
  );

  const { error } = await supabase.auth.verifyOtp({
    type: "recovery",
    token_hash: tokenHash!,
  });

  if (error) {
    console.warn("[auth-confirm] recovery verification failed", {
      code: error.code,
      message: error.message,
    });
    return NextResponse.redirect(failure);
  }

  success.cookies.set(PASSWORD_RECOVERY_COOKIE, "1", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: PASSWORD_RECOVERY_MAX_AGE_SECONDS,
  });

  return success;
}
