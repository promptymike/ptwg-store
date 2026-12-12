import { type NextRequest, NextResponse } from "next/server";

import { updateSupabaseSession } from "@/lib/supabase/middleware";
import { isCrossOriginMutation, isPrivateApiPath } from "@/lib/http-security";

export default async function proxy(request: NextRequest) {
  // The aggregate counter validates its own origin and needs no session.
  if (request.nextUrl.pathname === "/api/funnel-count") return NextResponse.next();
  if (isCrossOriginMutation(request)) {
    return NextResponse.json(
      { message: "Niedozwolone źródło żądania." },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const response = await updateSupabaseSession(request);
  if (isPrivateApiPath(request.nextUrl.pathname)) {
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("CDN-Cache-Control", "no-store");
    response.headers.set("Vercel-CDN-Cache-Control", "no-store");
  }
  return response;
}

export const config = {
  matcher: [
    "/api/:path*",
    "/((?!$|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
