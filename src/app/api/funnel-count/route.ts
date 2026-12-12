import { z } from "zod";
import { campaignLabel, funnelEvents } from "@/lib/funnel";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const label = z.union([z.literal(""), z.string().regex(campaignLabel)])
  .optional().transform(value => value || "(none)");
const payload = z.strictObject({
  event_name: z.enum(funnelEvents),
  utm_campaign: label,
  utm_content: label,
});

function allowedSource(request: Request) {
  const origin = request.headers.get("origin");
  const source = origin ?? request.headers.get("referer");
  if (!source) return false;
  try {
    const url = new URL(source);
    if (origin !== null && origin !== url.origin) return false;
    if (url.username || url.password || url.host !== request.headers.get("host")) return false;
    if (url.origin === "https://templify.pl" || url.origin === "https://www.templify.pl") return true;
    return process.env.NODE_ENV !== "production" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const mediaType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!allowedSource(request) || mediaType !== "application/json" ||
      Number(request.headers.get("content-length")) > 1024) {
    return new Response(null, { status: 400 });
  }
  const parsed = payload.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });

  try {
    const client = createSupabaseAdminClient();
    if (!client) return new Response(null, { status: 503 });
    const { event_name, utm_campaign, utm_content } = parsed.data;
    const { error } = await client.rpc("increment_funnel_count", {
      p_event_name: event_name, p_utm_campaign: utm_campaign, p_utm_content: utm_content,
    });
    return new Response(null, { status: error ? 503 : 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
