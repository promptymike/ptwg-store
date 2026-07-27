import { randomBytes } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "../src/types/database.types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey =
  process.env.SUPABASE_SECRET_KEY ??
  process.env.SUPABASE_SERVICE_ROLE_KEY;
const ephemeralUsersEnabled =
  process.env.E2E_CREATE_EPHEMERAL_USER === "true";
const canRun = Boolean(ephemeralUsersEnabled && supabaseUrl && serviceKey);

let admin: SupabaseClient<Database>;
let customerUserId = "";
let customerEmail = "";
let customerPassword = "";
let adminUserId = "";
let adminEmail = "";
let adminPassword = "";
let adminAllowlistId = "";

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForProfile(
  userId: string,
  expectedRole: "admin" | "user",
) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const { data, error } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", userId)
      .maybeSingle();

    if (error) throw error;
    if (data) {
      expect(data.role).toBe(expectedRole);
      return;
    }
    await delay(250);
  }

  throw new Error(`Profil ${expectedRole} nie powstał po utworzeniu użytkownika.`);
}

async function setTesterAccess(userId: string, isTester: boolean) {
  const { data, error } = await admin
    .from("profiles")
    .update({ is_tester: isTester })
    .eq("id", userId)
    .select("role, is_tester")
    .single();
  if (error) throw error;
  expect(data.is_tester).toBe(isTester);
  return data.role;
}

async function prepareBrowser(page: Page) {
  await page.addInitScript(() => {
    const consent = {
      necessary: true,
      analytics: false,
      marketing: false,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem("templify-cookie-consent", JSON.stringify(consent));
    localStorage.setItem("templify:onboarding:store-tour-v1", "1");
    localStorage.setItem("templify:onboarding:admin-tour-v3", "1");
  });
}

async function login(
  page: Page,
  nextPath: string,
  credentials: { email: string; password: string },
) {
  await prepareBrowser(page);
  await page.goto(`/logowanie?next=${encodeURIComponent(nextPath)}`);
  await page.getByLabel("Adres e-mail").fill(credentials.email);
  await page.getByLabel("Hasło").fill(credentials.password);
  await page
    .locator("form")
    .getByRole("button", { name: "Zaloguj się", exact: true })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`${nextPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\?|$)`),
    { timeout: 20_000 },
  );
}

test.describe("komercyjne przepływy zalogowanego użytkownika", () => {
  test.skip(
    !canRun,
    "Ustaw E2E_CREATE_EPHEMERAL_USER=true oraz klucz serwisowy Supabase.",
  );

  test.beforeAll(async ({}, testInfo) => {
    admin = createClient<Database>(supabaseUrl!, serviceKey!, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const projectSlug = testInfo.project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    const runId = `${Date.now()}-${projectSlug}-${randomBytes(3).toString("hex")}`;
    customerEmail = `codex-audit+customer-${runId}@example.com`;
    customerPassword = `${randomBytes(18).toString("base64url")}Aa1!`;
    adminEmail = `codex-audit+admin-${runId}@example.com`;
    adminPassword = `${randomBytes(18).toString("base64url")}Aa1!`;

    const { data: customer, error: customerError } =
      await admin.auth.admin.createUser({
      email: customerEmail,
      password: customerPassword,
      email_confirm: true,
      user_metadata: {
        full_name: "Codex Audit",
        terms_accepted_at: new Date().toISOString(),
        terms_version: "commercial-e2e",
        privacy_notice_acknowledged_at: new Date().toISOString(),
      },
    });
    if (customerError) throw customerError;
    if (!customer.user) {
      throw new Error("Supabase nie zwrócił utworzonego klienta.");
    }
    customerUserId = customer.user.id;
    await waitForProfile(customerUserId, "user");

    const { data: allowlist, error: allowlistError } = await admin
      .from("admin_allowlist")
      .insert({
        email: adminEmail,
        note: `Ephemeral commercial E2E ${runId}`,
        is_active: true,
      })
      .select("id")
      .single();
    if (allowlistError) throw allowlistError;
    adminAllowlistId = allowlist.id;

    const { data: adminUser, error: adminError } =
      await admin.auth.admin.createUser({
        email: adminEmail,
        password: adminPassword,
        email_confirm: true,
        user_metadata: {
          full_name: "Codex Audit Admin",
          terms_accepted_at: new Date().toISOString(),
          terms_version: "commercial-e2e",
          privacy_notice_acknowledged_at: new Date().toISOString(),
        },
      });
    if (adminError) throw adminError;
    if (!adminUser.user) {
      throw new Error("Supabase nie zwrócił utworzonego administratora.");
    }
    adminUserId = adminUser.user.id;
    await waitForProfile(adminUserId, "admin");
    expect(await setTesterAccess(adminUserId, true)).toBe("admin");
  });

  test.afterAll(async () => {
    if (!admin) return;
    const cleanupErrors: string[] = [];

    for (const [id, email] of [
      [customerUserId, customerEmail],
      [adminUserId, adminEmail],
    ] as const) {
      if (id && email.startsWith("codex-audit+")) {
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) cleanupErrors.push(error.message);
      }
    }

    if (adminAllowlistId && adminEmail.startsWith("codex-audit+")) {
      const { error } = await admin
        .from("admin_allowlist")
        .delete()
        .eq("id", adminAllowlistId);
      if (error) cleanupErrors.push(error.message);
    }

    if (cleanupErrors.length > 0) {
      throw new Error(`Niepełne sprzątanie E2E: ${cleanupErrors.join("; ")}`);
    }
  });

  test("klient: konto, biblioteka, odmowa admina, koszyk i checkout bez obciążenia karty", async ({
    page,
  }) => {
    await login(page, "/konto", {
      email: customerEmail,
      password: customerPassword,
    });

    await expect(page.getByRole("heading", { name: "Codex Audit" })).toBeVisible();
    await expect(
      page.locator("main").getByText(customerEmail, { exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.locator("main").getByText("user", { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Zgłoś błąd" })).toHaveCount(0);

    const forbiddenFeedback = await page.request.post("/api/tester-feedback", {
      data: {
        category: "bug",
        message: "Kontrolna próba zwykłego użytkownika",
        pageUrl: page.url(),
        viewport: "e2e",
      },
    });
    expect(forbiddenFeedback.status()).toBe(403);

    await page.goto("/biblioteka");
    await expect(
      page.getByRole("heading", {
        name: "Twoja biblioteka czeka na pierwszy produkt",
      }),
    ).toBeVisible();

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/konto\?denied=admin$/);
    await expect(
      page
        .locator("main")
        .getByText(/To konto nie ma uprawnień administracyjnych/i)
        .first(),
    ).toBeVisible();

    await page.goto("/produkty");
    const productHref = await page
      .locator('a[href^="/produkty/"]')
      .first()
      .getAttribute("href");
    expect(productHref).toBeTruthy();
    await page.goto(productHref!);
    const unavailable = page
      .getByRole("button", { name: "Zakupy chwilowo niedostępne" })
      .first();
    const addToCart = page
      .getByRole("button", { name: /Dodaj do koszyka/i })
      .first();
    if ((await unavailable.count()) > 0) {
      await expect(unavailable).toBeDisabled();
      const unavailableCheckout = await page.request.post("/api/checkout", {
        data: { items: [] },
      });
      expect(unavailableCheckout.status()).toBe(503);
    } else {
      await expect(addToCart).toBeVisible();
      await addToCart.click();
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem("ptwg.cart")))
        .toBeTruthy();

      await page.goto("/checkout");
      await expect(
        page.getByRole("heading", { name: "Finalizacja zamówienia" }),
      ).toBeVisible();
      await expect(page.getByLabel("Adres e-mail do zamówienia")).toHaveValue(
        customerEmail,
      );

      const payButton = page.getByRole("button", {
        name: "Zamawiam i płacę",
      });
      await expect(payButton).toBeDisabled();
      await page
        .getByRole("checkbox", { name: /Akceptuję.*Regulamin/i })
        .check();
      await expect(payButton).toBeEnabled();

      const invalidCheckout = await page.request.post("/api/checkout", {
        data: { items: [] },
      });
      expect(invalidCheckout.status()).toBe(400);
    }

    await page.goto("/konto");
    await page.getByRole("button", { name: "Wyloguj" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/biblioteka");
    await expect(page).toHaveURL(/\/logowanie\?next=%2Fbiblioteka$/);
  });

  test("admin i tester: panel działa, nie pokazuje fikcyjnego social proof i zapisuje zgłoszenie", async ({
    page,
  }) => {
    await login(page, "/admin", {
      email: adminEmail,
      password: adminPassword,
    });

    await expect(
      page.getByRole("heading", { name: /CMS-lite dla operacji i treści/i }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Recenzje" })).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(
      /bestseller|recenzj|opini[aei]|gwiazdek/i,
    );

    await page.goto("/admin/produkty");
    await expect(page.locator("body")).not.toContainText(/bestseller/i);

    await page.goto("/admin/content");
    await expect(page.locator("body")).not.toContainText(
      /testimonials|recenzj|opini[aei]/i,
    );

    await page.goto("/admin/ustawienia");
    await expect(page.locator("body")).not.toContainText(/bestseller/i);

    await page.goto("/admin/maile");
    await expect(
      page.getByRole("heading", { name: "Historia i ponowienia" }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/maile$/);

    const removedReviewsRoute = await page.goto("/admin/recenzje");
    expect(removedReviewsRoute?.status()).toBe(404);

    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Zgłoś błąd" }),
    ).toBeVisible();

    const marker = `E2E commercial audit ${Date.now()} ${randomBytes(3).toString("hex")}`;
    try {
      const feedback = await page.request.post("/api/tester-feedback", {
        data: {
          category: "bug",
          message: marker,
          pageUrl: page.url(),
          viewport: "e2e",
        },
      });
      expect(feedback.status(), await feedback.text()).toBe(200);

      const { data, error } = await admin
        .from("tester_feedback")
        .select("id, status")
        .eq("user_id", adminUserId)
        .eq("message", marker)
        .single();
      if (error) throw error;
      expect(data.status).toBe("new");
    } finally {
      const { error } = await admin
        .from("tester_feedback")
        .delete()
        .eq("user_id", adminUserId)
        .eq("message", marker);
      if (error) throw error;
    }
  });
});
