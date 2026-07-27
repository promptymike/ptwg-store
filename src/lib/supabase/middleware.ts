import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { env, hasSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database.types";

function copyCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie);
  });

  ["cache-control", "expires", "pragma"].forEach((header) => {
    const value = from.headers.get(header);
    if (value) {
      to.headers.set(header, value);
    }
  });
}

function hasSupabaseAuthCookie(request: NextRequest) {
  // Large sessions (e.g. Google OAuth with provider tokens) get chunked by
  // @supabase/ssr into `sb-…-auth-token.0`, `.1`, … — an endsWith check
  // misses those, which bounced logged-in users into a /biblioteka ⇄
  // /logowanie redirect loop. `includes` also matches the PKCE
  // code-verifier cookie, which is fine: this is only a fast-path gate and
  // getClaims() below still decides for real.
  return request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"));
}

function clearSupabaseAuthCookies(
  request: NextRequest,
  response: NextResponse,
) {
  request.cookies
    .getAll()
    .filter(
      (cookie) =>
        cookie.name.startsWith("sb-") &&
        cookie.name.includes("-auth-token"),
    )
    .forEach((cookie) => {
      request.cookies.delete(cookie.name);
      response.cookies.delete(cookie.name);
    });
}

function buildLoginRedirect(request: NextRequest, response: NextResponse) {
  const loginUrl = new URL("/logowanie", request.url);
  loginUrl.searchParams.set("next", request.nextUrl.pathname);
  const redirectResponse = NextResponse.redirect(loginUrl);
  copyCookies(response, redirectResponse);
  return redirectResponse;
}

export async function updateSupabaseSession(request: NextRequest) {
  if (!hasSupabaseEnv() || !env.supabaseUrl || !env.supabasePublishableKey) {
    return NextResponse.next({ request });
  }

  const pathname = request.nextUrl.pathname;
  const requiresAdmin = pathname.startsWith("/admin");
  const requiresUser =
    pathname.startsWith("/konto") || pathname.startsWith("/biblioteka");
  const requiresAuth = requiresAdmin || requiresUser;
  const hasAuthCookie = hasSupabaseAuthCookie(request);

  let response = NextResponse.next({ request });

  if (requiresAuth && !hasAuthCookie) {
    return buildLoginRedirect(request, response);
  }
  if (!hasAuthCookie) {
    return response;
  }

  const supabase = createServerClient<Database>(
    env.supabaseUrl,
    env.supabasePublishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );

          response = NextResponse.next({ request });

          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  let userId: string | null = null;
  try {
    const { data, error } = await supabase.auth.getClaims();
    if (error) {
      clearSupabaseAuthCookies(request, response);
    } else {
      userId = data?.claims?.sub ?? null;
    }
  } catch {
    // A deleted/rotated refresh token can throw instead of returning an Auth
    // error. Treat the cookie as stale and let the browser start a clean
    // session, without turning an expected auth condition into a 500.
    clearSupabaseAuthCookies(request, response);
  }

  if (!requiresAuth) {
    return response;
  }

  if (!userId) {
    return buildLoginRedirect(request, response);
  }

  if (!requiresAdmin) {
    return response;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (profile?.role !== "admin") {
    const accountUrl = new URL("/konto", request.url);
    accountUrl.searchParams.set("denied", "admin");
    const redirectResponse = NextResponse.redirect(accountUrl);
    copyCookies(response, redirectResponse);
    return redirectResponse;
  }

  return response;
}
