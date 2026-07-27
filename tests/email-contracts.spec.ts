import { expect, test } from "@playwright/test";

import { sanitizeAnalyticsProperties } from "../src/lib/analytics/privacy";
import { renderCartAbandonmentEmail } from "../src/lib/email/cart-abandonment-template";
import {
  renderDripOfferEmail,
  renderDripTipEmail,
} from "../src/lib/email/drip-templates";
import {
  renderGiftCodePurchaserEmail,
  renderGiftCodeRecipientEmail,
} from "../src/lib/email/gift-templates";
import {
  inboundPlainText,
  inboundTicketNumber,
  isAutomatedInbound,
  isSupportRecipient,
  mailboxAddress,
} from "../src/lib/email/inbound";
import { renderNewsletterWelcomeEmail } from "../src/lib/email/newsletter-templates";
import {
  renderAccountDeletionEmail,
  renderEmailChangeEmail,
  renderOrderConfirmationEmail,
  renderPasswordChangedEmail,
  renderPasswordResetEmail,
  renderPaymentFailedEmail,
  renderRefundConfirmationEmail,
  renderSignupConfirmationEmail,
} from "../src/lib/email/templates";

const urls = {
  account: "https://templify.pl/konto#ustawienia",
  activation:
    "https://templify.pl/aktywuj-konto?token_hash=test-token&type=signup",
  cart: "https://templify.pl/checkout",
  confirmation:
    "https://templify.pl/potwierdz-email?token_hash=test-token&type=email_change",
  orders: "https://templify.pl/konto#zamowienia",
  reset: "https://templify.pl/reset-hasla/potwierdz?token_hash=test-token",
  unsubscribe:
    "https://templify.pl/newsletter/wypisz?token=00000000-0000-4000-8000-000000000001",
};

function expectBrandAndWorkingLinks(message: {
  html: string;
  text: string;
  subject: string;
}) {
  expect(message.subject.trim().length).toBeGreaterThan(5);
  expect(message.html).toContain("templify.pl");
  expect(message.html).toContain("kontakt@templify.pl");
  expect(message.text).toContain("templify.pl");
  expect(message.html).not.toContain("ptwgadmin@gmail.com");
  expect(message.text).not.toContain("ptwgadmin@gmail.com");
  expect(message.html).not.toContain('href="#"');
  expect(message.html).not.toContain("undefined");

  for (const match of message.html.matchAll(/href="([^"]+)"/g)) {
    const href = match[1];
    expect(
      href.startsWith("https://") || href.startsWith("mailto:"),
      `Nieprawidłowy link: ${href}`,
    ).toBe(true);
  }
}

test("maile konta mają markę, prawdziwą domenę i działające linki", () => {
  const messages = [
    renderSignupConfirmationEmail({ confirmationUrl: urls.activation }),
    renderPasswordResetEmail({ resetUrl: urls.reset, expiresInMinutes: 60 }),
    renderPasswordChangedEmail({ resetUrl: urls.reset }),
    renderEmailChangeEmail({
      confirmationUrl: urls.confirmation,
      otherAddress: "nowy@example.com",
      sentToNewAddress: false,
    }),
    renderEmailChangeEmail({
      confirmationUrl: urls.confirmation,
      otherAddress: "stary@example.com",
      sentToNewAddress: true,
    }),
    renderAccountDeletionEmail({
      accountUrl: urls.account,
      scheduledFor: "2026-08-10T10:00:00.000Z",
    }),
    renderAccountDeletionEmail({
      accountUrl: urls.account,
      scheduledFor: "2026-08-10T10:00:00.000Z",
      cancelled: true,
    }),
  ];

  for (const message of messages) expectBrandAndWorkingLinks(message);
  expect(messages[0].html).toContain(urls.activation.replace(/&/g, "&"));
  expect(messages[1].html).toContain(urls.reset);
  expect(messages[2].html).toContain(urls.reset);
  expect(messages[3].html).toContain(urls.confirmation);
  expect(messages[4].html).toContain(urls.confirmation);
});

test("maile zakupowe zawierają potwierdzenia, kwoty i legalne odnośniki", () => {
  const order = renderOrderConfirmationEmail({
    customerName: "Jan Testowy",
    email: "jan@example.com",
    orderNumber: "TMP-2026-0001",
    items: [{ productName: "Planer finansowy", quantity: 1, unitPrice: 49 }],
    total: 49,
    libraryUrl: "https://templify.pl/biblioteka",
    orderDate: "2026-07-27T10:00:00.000Z",
    digitalDeliveryConsentAt: "2026-07-27T10:00:00.000Z",
    termsVersion: "2026-07-27",
    termsUrl: "https://templify.pl/regulamin",
    supportUrl: "https://templify.pl/pomoc",
  });
  const refund = renderRefundConfirmationEmail({
    orderNumber: "TMP-2026-0001",
    amount: 49,
    fullyRefunded: true,
    ordersUrl: urls.orders,
  });
  const failed = renderPaymentFailedEmail({ retryUrl: urls.cart });

  for (const message of [order, refund, failed]) {
    expectBrandAndWorkingLinks(message);
  }
  expect(order.html).toContain("Sklep: templify.pl");
  expect(order.html).toContain("Regulamin");
  expect(order.html).toContain("Pomoc i reklamacje");
  expect(order.text).toContain("Dokument sprzedaży otrzymasz na żądanie");
  expect(order.text).toContain("49");
  expect(refund.text).toContain("TMP-2026-0001");
});

test("analityka usuwa PII także z zagnieżdżonych właściwości", () => {
  const sanitized = sanitizeAnalyticsProperties({
    orderId: "order-123",
    amount: 49,
    email: "klient@example.com",
    customer_email: "drugi@example.com",
    fullName: "Jan Testowy",
    items: [
      {
        productName: "Planer finansowy",
        emailAddress: "odbiorca@example.com",
        price: 49,
      },
    ],
    attribution: {
      campaign: "summer",
      phone_number: "+48 500 000 000",
    },
    accidentalValue: "ukryty@example.com",
  });

  expect(sanitized).toEqual({
    orderId: "order-123",
    amount: 49,
    items: [{ productName: "Planer finansowy", price: 49 }],
    attribution: { campaign: "summer" },
  });
});

test("maile marketingowe zawsze zawierają wypisanie i nie obiecują fikcyjnej ważności", () => {
  const messages = [
    renderNewsletterWelcomeEmail({ unsubscribeUrl: urls.unsubscribe }),
    renderDripTipEmail({ unsubscribeUrl: urls.unsubscribe }),
    renderDripOfferEmail({
      promoCode: "TEMPLIFY15",
      percentOff: 15,
      productsUrl: "https://templify.pl/produkty",
      unsubscribeUrl: urls.unsubscribe,
    }),
    renderCartAbandonmentEmail({
      cartUrl: urls.cart,
      promoCode: "WRACAM10",
      percentOff: 10,
      unsubscribeUrl: urls.unsubscribe,
    }),
  ];

  for (const message of messages) {
    expect(message.html).toContain(urls.unsubscribe);
    expect(message.text).toContain(urls.unsubscribe);
    expect(message.html).not.toMatch(/ważny (?:przez )?(?:48 godzin|7 dni)/i);
  }
  expect(messages[0].text).toContain("nie częściej niż raz w tygodniu");
});

test("maile prezentowe mają właściwe role odbiorców i kod", () => {
  const purchaser = renderGiftCodePurchaserEmail({
    code: "GIFT-TEST-123",
    amountLabel: "50 zł",
    recipientEmail: "odbiorca@example.com",
    expiresAt: new Date("2027-07-27T10:00:00.000Z"),
    cartUrl: "https://templify.pl/koszyk?gift=GIFT-TEST-123",
  });
  const recipient = renderGiftCodeRecipientEmail({
    code: "GIFT-TEST-123",
    amountLabel: "50 zł",
    recipientName: "Odbiorca",
    message: "Miłego czytania",
    expiresAt: new Date("2027-07-27T10:00:00.000Z"),
    cartUrl: "https://templify.pl/koszyk?gift=GIFT-TEST-123",
  });

  for (const message of [purchaser, recipient]) {
    expect(message.html).toContain("GIFT-TEST-123");
    expect(message.html).toContain("templify.pl");
    expect(message.html).not.toContain("ptwgadmin@gmail.com");
  }
});

test("publiczne endpointy samoobsługi i crony odrzucają anonimowych", async ({
  request,
}) => {
  for (const [method, route, data] of [
    ["patch", "/api/account/profile", { fullName: "Anonim" }],
    ["patch", "/api/account/email", { newEmail: "nowy@example.com" }],
    ["patch", "/api/account/password", {
      currentPassword: "Haslo123!",
      password: "NoweHaslo123!",
      passwordConfirmation: "NoweHaslo123!",
    }],
    ["patch", "/api/account/marketing", { enabled: false }],
    ["post", "/api/account/deletion", { confirmation: "USUŃ KONTO" }],
  ] as const) {
    const response = await request[method](route, { data });
    expect(response.status(), `${method.toUpperCase()} ${route}`).toBe(401);
  }

  expect((await request.get("/api/account/export")).status()).toBe(401);
  expect([401, 503]).toContain(
    (await request.get("/api/cron/email-outbox")).status(),
  );
  expect([401, 503]).toContain(
    (await request.get("/api/cron/account-deletion")).status(),
  );

  const adminEmails = await request.get("/admin/maile", {
    maxRedirects: 0,
  });
  expect([302, 303, 307, 308]).toContain(adminEmails.status());
  const adminRedirect = new URL(
    adminEmails.headers().location!,
    "http://localhost",
  );
  expect(adminRedirect.pathname).toBe("/logowanie");
  expect(adminRedirect.searchParams.get("next")).toBe("/admin/maile");
});

test("Supabase rozpoczyna prawdziwy OAuth Google z powrotem do templify.pl", async ({
  request,
}) => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  test.skip(
    !supabaseUrl || !publishableKey,
    "Brak publicznej konfiguracji Supabase do testu OAuth.",
  );

  const callbackUrl = new URL("/auth/callback", "https://templify.pl");
  callbackUrl.searchParams.set("next", "/konto");
  const authorizeUrl = new URL("/auth/v1/authorize", supabaseUrl);
  authorizeUrl.searchParams.set("provider", "google");
  authorizeUrl.searchParams.set("redirect_to", callbackUrl.toString());

  const response = await request.get(authorizeUrl.toString(), {
    headers: {
      apikey: publishableKey!,
    },
    maxRedirects: 0,
  });
  const location = response.headers().location;

  expect([302, 303, 307, 308]).toContain(response.status());
  expect(location).toBeTruthy();
  expect(new URL(location!).hostname).toMatch(
    /(^|\.)accounts\.google\.com$/,
  );
});

test.describe("obsługa poczty przychodzącej", () => {
  test("normalizuje adresy i rozpoznaje skrzynkę pomocy", () => {
    expect(mailboxAddress('Templify <KONTAKT@templify.pl>')).toBe(
      "kontakt@templify.pl",
    );
    expect(
      isSupportRecipient(["Other <inne@example.com>", "kontakt@templify.pl"]),
    ).toBe(true);
  });

  test("łączy odpowiedzi po numerze zgłoszenia", () => {
    expect(inboundTicketNumber("Re: Odpowiedź w sprawie TPL-00123")).toBe(
      "TPL-00123",
    );
    expect(inboundTicketNumber("Pytanie bez numeru")).toBeNull();
  });

  test("filtruje wiadomości wewnętrzne i automatyczne", () => {
    expect(isAutomatedInbound("kontakt@templify.pl", null)).toBe(true);
    expect(
      isAutomatedInbound("mailer@example.com", {
        "Auto-Submitted": "auto-generated",
      }),
    ).toBe(true);
    expect(isAutomatedInbound("klient@example.com", null)).toBe(false);
  });

  test("bezpiecznie tworzy tekst z wiadomości HTML", () => {
    expect(
      inboundPlainText(
        null,
        "<p>Dzień dobry</p><script>alert(1)</script><p>Proszę o pomoc.</p>",
      ),
    ).toBe("Dzień dobry\nProszę o pomoc.");
  });
});
