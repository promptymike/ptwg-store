import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import { syncStripeCatalog } from "@/lib/stripe/catalog-sync";
import { isCurrentUserAdmin } from "@/lib/session";

export const maxDuration = 60;

const bodySchema = z
  .object({
    createWebhookIfMissing: z.boolean().optional(),
  })
  .strict();

function tokenMatches(request: Request) {
  const configured = process.env.STRIPE_CATALOG_SYNC_TOKEN?.trim();
  const provided = request.headers.get("x-catalog-sync-token")?.trim();
  if (!configured || !provided) return false;

  const configuredBuffer = Buffer.from(configured);
  const providedBuffer = Buffer.from(provided);
  return (
    configuredBuffer.length === providedBuffer.length &&
    timingSafeEqual(configuredBuffer, providedBuffer)
  );
}

export async function POST(request: Request) {
  const authorizedByToken = tokenMatches(request);
  const authorizedByAdmin = authorizedByToken
    ? false
    : await isCurrentUserAdmin().catch(() => false);
  if (!authorizedByToken && !authorizedByAdmin) {
    return NextResponse.json(
      { message: "Brak uprawnień.", code: "forbidden" },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Niepoprawne dane synchronizacji.", code: "validation_error" },
      { status: 400 },
    );
  }

  try {
    const result = await syncStripeCatalog({
      createWebhookIfMissing:
        authorizedByToken &&
        parsed.data.createWebhookIfMissing === true,
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("[stripe-catalog-sync] failed", {
      message: error instanceof Error ? error.message : "unknown error",
    });
    return NextResponse.json(
      {
        message: "Synchronizacja katalogu Stripe nie powiodła się.",
        code: "stripe_catalog_sync_failed",
      },
      { status: 502 },
    );
  }
}
