import { randomBytes } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database, Tables } from "../src/types/database.types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey =
  process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const canRun = Boolean(
  process.env.E2E_CREATE_EPHEMERAL_USER === "true" &&
    supabaseUrl &&
    serviceKey,
);

let admin: SupabaseClient<Database>;
let email = "";
let newAddress = "";
let password = "";
let userId = "";

async function waitForOutbox(
  messageType: string,
  recipient: string,
): Promise<Tables<"email_outbox">> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const { data, error } = await admin
      .from("email_outbox")
      .select("*")
      .eq("message_type", messageType)
      .eq("recipient_email", recipient)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (data) return data;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Brak wiadomości ${messageType} dla testowego odbiorcy.`);
}

async function waitForDelivery(outboxId: string) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const { data, error } = await admin
      .from("email_outbox")
      .select("status, last_error")
      .eq("id", outboxId)
      .single();
    if (error) throw error;
    if (data.status === "delivered") return;
    if (
      ["bounced", "complained", "suppressed", "cancelled"].includes(
        data.status,
      )
    ) {
      throw new Error(
        `Wiadomość ${outboxId} ma stan ${data.status}: ${data.last_error ?? "brak szczegółów"}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Brak potwierdzenia dostawy wiadomości ${outboxId}.`);
}

function firstTemplifyUrl(html: string, path: string) {
  const matches = [...html.matchAll(/href="([^"]+)"/g)].map((match) =>
    match[1].replaceAll("&amp;", "&"),
  );
  const value = matches.find((href) => new URL(href).pathname === path);
  if (!value) throw new Error(`Brak linku ${path} w mailu.`);
  const url = new URL(value);
  return `${url.pathname}${url.search}${url.hash}`;
}

async function prepareBrowser(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "templify-cookie-consent",
      JSON.stringify({
        necessary: true,
        analytics: false,
        marketing: false,
        updatedAt: new Date().toISOString(),
      }),
    );
    localStorage.setItem("templify:onboarding:store-tour-v1", "1");
  });
}

test.describe("pełny cykl konta klienta i wiadomości", () => {
  test.describe.configure({ timeout: 120_000 });

  test.skip(
    !canRun,
    "Ustaw E2E_CREATE_EPHEMERAL_USER=true oraz klucz serwisowy Supabase.",
  );

  test.beforeAll(async ({}, testInfo) => {
    admin = createClient<Database>(supabaseUrl!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const run = `${Date.now()}-${testInfo.project.name}-${randomBytes(3).toString("hex")}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-");
    email = `codex-lifecycle-${run}@templify.pl`;
    newAddress = `new-${email}`;
    password = `${randomBytes(16).toString("base64url")}Aa1!`;
  });

  test.afterAll(async () => {
    if (!admin) return;
    if (!userId) {
      const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      userId = data.users.find((user) => user.email === email)?.id ?? "";
    }
    const recipients = [email, newAddress].filter(Boolean);
    const { data: outboxRows } = await admin
      .from("email_outbox")
      .select("resend_email_id")
      .in("recipient_email", recipients);
    const resendIds = (outboxRows ?? [])
      .map((row) => row.resend_email_id)
      .filter((value): value is string => Boolean(value));

    if (resendIds.length > 0) {
      await admin
        .from("email_webhook_events")
        .delete()
        .in("resend_email_id", resendIds);
    }

    if (userId) {
      await admin.from("account_deletion_requests").delete().eq("user_id", userId);
      await admin.from("email_outbox").delete().eq("recipient_user_id", userId);
    }
    await admin.from("email_outbox").delete().in("recipient_email", recipients);
    await admin.from("newsletter_subscribers").delete().eq("email", email);
    if (userId) await admin.auth.admin.deleteUser(userId);

    // Messages sent to our own receiving domain can reach the inbound webhook
    // several seconds after the outbound delivery webhook. Give those callbacks
    // time to arrive, then remove both the inbound rows and their distinct
    // `email.received` audit events.
    await new Promise((resolve) => setTimeout(resolve, 12_000));
    for (const recipient of recipients) {
      const { data: inboundRows } = await admin
        .from("inbound_emails")
        .select("id, provider_event_id, resend_email_id")
        .contains("recipients", [recipient]);
      const inboundIds = (inboundRows ?? []).map((row) => row.id);
      const providerEventIds = (inboundRows ?? []).map(
        (row) => row.provider_event_id,
      );
      const receivedEmailIds = (inboundRows ?? []).map(
        (row) => row.resend_email_id,
      );

      if (providerEventIds.length > 0) {
        await admin
          .from("email_webhook_events")
          .delete()
          .in("provider_event_id", providerEventIds);
      }
      if (receivedEmailIds.length > 0) {
        await admin
          .from("email_webhook_events")
          .delete()
          .in("resend_email_id", receivedEmailIds);
      }
      if (inboundIds.length > 0) {
        await admin.from("inbound_emails").delete().in("id", inboundIds);
      }
    }
  });

  test("rejestracja → aktywacja → reset → samoobsługa → wypisanie", async ({
    page,
    request,
  }) => {
    await prepareBrowser(page);

    const registration = await request.post("/api/auth/register", {
      data: {
        fullName: "Klient Cyklu",
        email,
        password,
        acceptedTerms: true,
        nextPath: "/konto",
      },
    });
    expect(registration.status(), await registration.text()).toBe(201);

    const activationMail = await waitForOutbox("signup-confirmation", email);
    expect(activationMail.status).toMatch(/sent|failed|delivered/);
    expect(activationMail.html_body).toContain("Aktywuj konto");
    await waitForDelivery(activationMail.id);
    userId = activationMail.recipient_user_id ?? "";
    expect(userId).toBeTruthy();

    await page.goto(firstTemplifyUrl(activationMail.html_body, "/aktywuj-konto"));
    await expect(
      page.getByRole("heading", { name: "Potwierdź aktywację" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Aktywuj konto" }).click();
    await expect(page).toHaveURL(/\/konto(?:\?|$)/, { timeout: 20_000 });
    await expect(page.getByText(email, { exact: true }).first()).toBeVisible();

    const reset = await page.request.post("/api/auth/password-reset/request", {
      data: { email },
    });
    expect(reset.status()).toBe(200);
    const resetMail = await waitForOutbox("password-reset", email);
    await waitForDelivery(resetMail.id);
    await page.goto(firstTemplifyUrl(resetMail.html_body, "/reset-hasla/potwierdz"));
    await page
      .getByRole("button", { name: "Potwierdź i ustaw nowe hasło" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Wybierz nowe hasło" }),
    ).toBeVisible();
    const nextPassword = `${randomBytes(16).toString("base64url")}Bb2!`;
    await page.getByLabel("Nowe hasło", { exact: true }).fill(nextPassword);
    await page.getByLabel("Powtórz nowe hasło").fill(nextPassword);
    await page.getByRole("button", { name: "Zapisz nowe hasło" }).click();
    await expect(page.getByText("Hasło zostało zmienione.")).toBeVisible();
    const passwordChangedMail = await waitForOutbox("password-changed", email);
    await waitForDelivery(passwordChangedMail.id);
    password = nextPassword;

    const profile = await page.request.patch("/api/account/profile", {
      data: { fullName: "Klient Po Zmianie" },
    });
    expect(profile.status(), await profile.text()).toBe(200);
    const marketing = await page.request.patch("/api/account/marketing", {
      data: { enabled: true },
    });
    expect(marketing.status(), await marketing.text()).toBe(200);
    const exported = await page.request.get("/api/account/export");
    expect(exported.status()).toBe(200);
    expect(exported.headers()["content-disposition"]).toContain("attachment");
    const exportBody = (await exported.json()) as {
      account: { email: string };
      profile: { full_name: string };
    };
    expect(exportBody.account.email).toBe(email);
    expect(exportBody.profile.full_name).toBe("Klient Po Zmianie");

    const { data: subscriber, error: subscriberError } = await admin
      .from("newsletter_subscribers")
      .select("unsubscribe_token, consent")
      .eq("email", email)
      .single();
    if (subscriberError) throw subscriberError;
    expect(subscriber.consent).toBe(true);
    await page.goto(`/newsletter/wypisz?token=${subscriber.unsubscribe_token}`);
    await page.getByRole("button", { name: "Potwierdź wypisanie" }).click();
    await expect(
      page.getByRole("heading", { name: "Adres został wypisany" }),
    ).toBeVisible();
    const { data: unsubscribed } = await admin
      .from("newsletter_subscribers")
      .select("consent, unsubscribed_at")
      .eq("email", email)
      .single();
    expect(unsubscribed).not.toBeNull();
    if (!unsubscribed) throw new Error("Brak subskrybenta po wypisaniu.");
    expect(unsubscribed.consent).toBe(false);
    expect(unsubscribed.unsubscribed_at).toBeTruthy();

    const deletion = await page.request.post("/api/account/deletion", {
      data: { confirmation: "USUŃ KONTO" },
    });
    expect(deletion.status(), await deletion.text()).toBe(200);
    const deletionMail = await waitForOutbox(
      "account-deletion-requested",
      email,
    );
    await waitForDelivery(deletionMail.id);
    const cancel = await page.request.delete("/api/account/deletion");
    expect(cancel.status(), await cancel.text()).toBe(200);
    const cancellationMail = await waitForOutbox(
      "account-deletion-cancelled",
      email,
    );
    await waitForDelivery(cancellationMail.id);

    const emailChange = await page.request.patch("/api/account/email", {
      data: { newEmail: newAddress, currentPassword: password },
    });
    expect(emailChange.status(), await emailChange.text()).toBe(200);
    const currentMail = await waitForOutbox("email-change-current", email);
    const newMail = await waitForOutbox("email-change-new", newAddress);
    await Promise.all([
      waitForDelivery(currentMail.id),
      waitForDelivery(newMail.id),
    ]);
    expect(currentMail.html_body).toContain("/potwierdz-email");
    expect(newMail.html_body).toContain("/potwierdz-email");
  });
});
