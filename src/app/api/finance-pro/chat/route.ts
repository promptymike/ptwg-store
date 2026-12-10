import {generateFinanceReply} from "@/lib/finance-pro/ai-provider";
import { z } from "zod";
import { financeSchema, todayISO } from "@/lib/finance-pro/model";
import { localAnswer } from "@/lib/finance-pro/assistant";

import { activeAccount, accountFor, documentFor, proAIConfigured, proDB, proUser } from "@/lib/finance-pro/server";

export const runtime = "nodejs";
const MODEL = "gpt-5.4-mini-2026-03-17";
const payloadSchema = z.object({
  data: financeSchema, month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(2500) })).min(1).max(12),
  useAI: z.boolean().default(false),
});
let calls: number[] = [];
function localOnly(request: Request) {
  const url = new URL(request.url);
  return process.env.NODE_ENV === "development" && !process.env.VERCEL && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export async function GET(request: Request) {
  try {
    const user = localOnly(request) ? null : await proUser();
    const access = localOnly(request) || Boolean(user && activeAccount(await accountFor(user.id)));
    const month = new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Warsaw",year:"numeric",month:"2-digit"}).format(new Date())+"-01";
    const usage = user ? await proDB().from("finance_pro_ai_usage").select("used").eq("user_id",user.id).eq("month",month).maybeSingle() : null;
    return json({ configured: access && proAIConfigured(), model: MODEL, remaining: access && user && !usage?.error ? Math.max(0,150-(usage?.data?.used ?? 0)) : undefined });
  } catch { return json({configured:false},503); }
}
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "Niedozwolone źródło żądania." }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "Wymagany JSON." }, 415);
  const reader = request.body?.getReader();
  if (!reader) return json({ error: "Brak danych." }, 400);
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    size += value.length;
    if (size > 1_000_000) { await reader.cancel(); return json({ error: "Dane są zbyt duże." }, 413); }
    chunks.push(value);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  let decoded: unknown; try { decoded = JSON.parse(raw); } catch { return json({ error: "Nieprawidłowy JSON." }, 400); }
  const parsed = payloadSchema.safeParse(decoded);
  if (!parsed.success) return json({ error: "Sprawdź dane rozmowy." }, 400);
  const { month, messages, useAI } = parsed.data;
  let data = parsed.data.data;
  const last = messages.at(-1)!;
  if (last.role !== "user") return json({ error: "Ostatnia wiadomość musi być pytaniem." }, 400);
  const today = todayISO();
  if (month < data.startDate.slice(0, 7) || month > today.slice(0, 7)) return json({ error: "Wybierz miesiąc z historii planera." }, 400);
  if (!useAI) return json({ content: localAnswer(last.content, data, month, today), source: "local" });
  if (!proAIConfigured()) return json({ error: "OpenAI nie jest jeszcze podłączone. Możesz korzystać z lokalnego podglądu odpowiedzi." }, 503);
  let remaining: number | undefined;
  if (!localOnly(request)) {
    const user = await proUser();
    if (!user) return json({error:"Zaloguj się, aby rozmawiać z AI."},401);
    try {
      if (!activeAccount(await accountFor(user.id))) return json({error:"Rozmowy AI wymagają aktywnego Pro."},403);
      data = await documentFor(user.id);
      if(month < data.startDate.slice(0,7) || month > today.slice(0,7)) return json({error:"Wybierz miesiąc z zapisanego budżetu."},400);
      const result = await proDB().rpc("finance_pro_use_ai",{p_user:user.id});
      if(result.error) return json({error:"Nie można sprawdzić limitu AI. Spróbuj później."},503);
      if(result.data < 0) return json({error:"Wykorzystano limit: 150 pytań w miesiącu kalendarzowym lub 10 na minutę."},429);
      remaining=result.data;
    } catch { return json({error:"Nie udało się odczytać budżetu."},503); }
  }
  const now = Date.now(); calls = calls.filter(t => t > now - 86400000);
  if (localOnly(request) && (calls.length >= 200 || calls.filter(t => t > now - 60000).length >= 10)) return json({ error: "Osiągnięto limit lokalnych testów AI. Spróbuj później." }, 429);
  if(localOnly(request)) calls.push(now);
  return generateFinanceReply(data,month,messages,remaining);
}
