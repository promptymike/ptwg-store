import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

import { localizePlannerAssets } from "@/lib/planners/assets";
import { renderPlannerBridge } from "@/lib/planners/bridge";
import { verifyPlannerEmbedAccessToken } from "@/lib/planners/embed-access";
import { enhanceFinanceTemplate } from "@/lib/planners/finance-owned/template";

const slug = "planer-finansow";

export async function GET(request: Request) {
  const access = new URL(request.url).searchParams.get("access");
  if (!verifyPlannerEmbedAccessToken(access, slug)) {
    return new NextResponse("Sesja planera wygasła. Otwórz planer ponownie z biblioteki.", {
      status: 401, headers: { "Cache-Control": "private, no-store" },
    });
  }

  // WebKit can reject 'self' scripts inside an opaque sandbox. Inline the same trusted
  // local Chart.js build there, keeping both CSP and the sandbox unchanged.
  const agent = request.headers.get("user-agent") ?? "";
  const webkit = /AppleWebKit/i.test(agent) && !/Chrome\/|Chromium\//i.test(agent);
  // Literal paths allow tracing without changing shared outputFileTracingIncludes.
  const [base, script, styles, chart] = await Promise.all([
    readFile(path.join(process.cwd(), "templates/interactive-planners/planer-finansow.html"), "utf8"),
    readFile(path.join(process.cwd(), "src/lib/planners/finance-owned/iframe.js"), "utf8"),
    readFile(path.join(process.cwd(), "src/lib/planners/finance-owned/iframe.css"), "utf8"),
    webkit ? readFile(path.join(process.cwd(), "node_modules/chart.js/dist/chart.umd.js"), "utf8") : null,
  ]);
  const html = enhanceFinanceTemplate(
    localizePlannerAssets(base), renderPlannerBridge(slug, "owned", false), script, styles, chart,
  );
  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": [
        "default-src 'none'",
        "script-src 'unsafe-inline' 'self'",
        "style-src 'unsafe-inline' 'self' https://fonts.googleapis.com",
        "font-src https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https://*.basemaps.cartocdn.com",
        "connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com",
        "frame-src 'none'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'self'",
      ].join("; "),
      "Referrer-Policy": "same-origin",
    },
  });
}
