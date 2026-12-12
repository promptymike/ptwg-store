"use client";

import { useState } from "react";
import type { AuthError } from "@supabase/supabase-js";
import { Loader2 } from "lucide-react";
import Link from "next/link";

import { useAnalytics } from "@/components/analytics/analytics-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAuthCallbackUrl, normalizeAuthRedirectPath } from "@/lib/auth-url";
import { withCampaignTags } from "@/lib/attribution";
import { getMissingSupabaseEnv } from "@/lib/env";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { loginSchema, registerSchema } from "@/lib/validations/auth";

type AuthCardProps = {
  mode: "login" | "register";
  nextPath?: string;
  initialFeedback?: string | null;
};

type FeedbackTone = "info" | "error" | "success";

type Feedback = {
  message: string;
  tone: FeedbackTone;
  showResend?: boolean;
};

/**
 * Dopasowuje surowy komunikat Supabase do stabilnego kodu używanego przez UI.
 * Supabase zwraca kody w `AuthError.code` dopiero od nowszych SDK, więc
 * dublujemy logikę przez prosty match po `message`.
 */
function categorizeAuthError(error: AuthError | Error): {
  code: "invalid_credentials" | "email_not_confirmed" | "rate_limited" | "user_already_registered" | "unknown";
  message: string;
} {
  const raw = error.message ?? "";
  const lowered = raw.toLowerCase();

  if (lowered.includes("email not confirmed") || lowered.includes("confirm your email")) {
    return {
      code: "email_not_confirmed",
      message:
        "Twój adres e-mail nie został jeszcze potwierdzony. Sprawdź skrzynkę i kliknij link aktywacyjny, albo wyślij go ponownie.",
    };
  }

  if (lowered.includes("invalid login credentials") || lowered.includes("invalid credentials")) {
    return {
      code: "invalid_credentials",
      message: "Nieprawidłowy adres e-mail lub hasło.",
    };
  }

  if (lowered.includes("rate limit") || lowered.includes("too many")) {
    return {
      code: "rate_limited",
      message:
        "Zbyt wiele prób. Odczekaj chwilę (zwykle 30-60 sekund) i spróbuj ponownie.",
    };
  }

  if (lowered.includes("already registered") || lowered.includes("already exists")) {
    return {
      code: "user_already_registered",
      message:
        "Konto z tym adresem już istnieje. Przejdź do logowania albo zresetuj hasło.",
    };
  }

  return {
    code: "unknown",
    message: raw || "Nie udało się ukończyć operacji. Spróbuj ponownie za chwilę.",
  };
}

function redirectAfterAuth(nextPath: string) {
  window.location.assign(withCampaignTags(normalizeAuthRedirectPath(nextPath)));
}

export function AuthCard({
  mode,
  nextPath = "/konto",
  initialFeedback = null,
}: AuthCardProps) {
  const { track } = useAnalytics();
  const checkoutRegistration = mode === "register" && nextPath === "/checkout";
  const checkoutFieldClass = nextPath === "/checkout"
    ? "border-[#758479] focus:border-[#245c44] focus:outline-2 focus:outline-solid focus:outline-offset-2 focus:outline-[#245c44] dark:border-[#96a79b] dark:focus:border-[#a6d8b9] dark:focus:outline-[#a6d8b9]"
    : undefined;
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(
    initialFeedback ? { message: initialFeedback, tone: "error" } : null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  async function handleGoogleSignIn() {
    setFeedback(null);
    track(mode === "login" ? "login_started" : "signup_started", {
      method: "google",
    });

    if (mode === "register" && !acceptedTerms) {
      track("signup_failed", {
        method: "google",
        reason: "terms_not_accepted",
      });
      setFeedback({
        message:
          "Przed utworzeniem konta zaakceptuj regulamin i potwierdź zapoznanie się z polityką prywatności.",
        tone: "error",
      });
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      track(mode === "login" ? "login_failed" : "signup_failed", {
        method: "google",
        reason: "auth_unavailable",
      });
      console.warn("Auth missing env:", getMissingSupabaseEnv().join(", "));
      setFeedback({
        message:
          "Logowanie jest chwilowo niedostępne. Spróbuj ponownie za chwilę lub napisz na kontakt@templify.pl.",
        tone: "error",
      });
      return;
    }

    setIsGoogleLoading(true);
    try {
      // Pełny redirect na Google → Supabase odsyła na /auth/callback z kodem
      // PKCE, który wymieniamy na sesję (ten sam route co linki z maili).
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: getAuthCallbackUrl(withCampaignTags(nextPath)),
        },
      });

      if (error) {
        const authError = categorizeAuthError(error);
        track(mode === "login" ? "login_failed" : "signup_failed", {
          method: "google",
          reason: authError.code,
        });
        setFeedback({
          message: authError.message,
          tone: "error",
        });
        setIsGoogleLoading(false);
      }
      // Przy sukcesie przeglądarka opuszcza stronę — nie zdejmujemy spinnera,
      // żeby przycisk nie "mrugnął" tuż przed redirectem.
    } catch (error) {
      track(mode === "login" ? "login_failed" : "signup_failed", {
        method: "google",
        reason: "unexpected_error",
      });
      setFeedback({
        message:
          error instanceof Error
            ? categorizeAuthError(error).message
            : "Nie udało się rozpocząć logowania przez Google.",
        tone: "error",
      });
      setIsGoogleLoading(false);
    }
  }

  async function handleResendConfirmation() {
    if (!email) {
      setFeedback({
        message: "Podaj adres e-mail, aby wysłać link aktywacyjny ponownie.",
        tone: "error",
      });
      return;
    }

    setIsResending(true);
    try {
      const response = await fetch("/api/auth/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, nextPath }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { message?: string }
        | null;
      if (!response.ok) {
        setFeedback({
          message: payload?.message ?? "Nie udało się wysłać linku.",
          tone: "error",
        });
        return;
      }

      setFeedback({
        message:
          payload?.message ??
          "Jeśli konto oczekuje na aktywację, wysłaliśmy nowy link.",
        tone: "success",
      });
    } catch (error) {
      setFeedback({
        message:
          error instanceof Error
            ? error.message
            : "Nie udało się wysłać linku. Spróbuj ponownie.",
        tone: "error",
      });
    } finally {
      setIsResending(false);
    }
  }

  async function handleSubmit() {
    setFeedback(null);
    track(mode === "login" ? "login_started" : "signup_started", {
      method: "password",
    });

    const supabase = mode === "login" ? createSupabaseBrowserClient() : null;

    if (mode === "login" && !supabase) {
      track("login_failed", {
        method: "password",
        reason: "auth_unavailable",
      });
      console.warn("Auth missing env:", getMissingSupabaseEnv().join(", "));
      setFeedback({
        message:
          "Logowanie jest chwilowo niedostępne. Spróbuj ponownie za chwilę lub napisz na kontakt@templify.pl.",
        tone: "error",
      });
      return;
    }

    setIsLoading(true);

    try {
      if (mode === "login") {
        if (!supabase) return;
        const result = loginSchema.safeParse({ email, password });

        if (!result.success) {
          track("login_failed", {
            method: "password",
            reason: "validation",
          });
          setFeedback({
            message: result.error.issues[0]?.message ?? "Formularz zawiera błąd.",
            tone: "error",
          });
          return;
        }

        const { error } = await supabase.auth.signInWithPassword({
          email: result.data.email,
          password: result.data.password,
        });

        if (error) {
          const { code, message } = categorizeAuthError(error);
          track("login_failed", {
            method: "password",
            reason: code,
          });
          setFeedback({
            message,
            tone: "error",
            showResend: code === "email_not_confirmed",
          });
          return;
        }

        redirectAfterAuth(nextPath);
        return;
      }

      const result = (checkoutRegistration ? registerSchema.omit({ fullName: true }) : registerSchema).safeParse({ fullName, email, password });

      if (!acceptedTerms) {
        track("signup_failed", {
          method: "password",
          reason: "terms_not_accepted",
        });
        setFeedback({
          message:
            "Przed utworzeniem konta zaakceptuj regulamin i potwierdź zapoznanie się z polityką prywatności.",
          tone: "error",
        });
        return;
      }

      if (!result.success) {
        track("signup_failed", {
          method: "password",
          reason: "validation",
        });
        setFeedback({
          message: result.error.issues[0]?.message ?? "Formularz zawiera błąd.",
          tone: "error",
        });
        return;
      }

      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: result.data.email,
          password: result.data.password,
          fullName: checkoutRegistration ? undefined : fullName,
          acceptedTerms: true,
          nextPath,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { message?: string; code?: string; checkoutReady?: boolean }
        | null;
      if (!response.ok) {
        track("signup_failed", {
          method: "password",
          reason: payload?.code ?? `http_${response.status}`,
        });
        setFeedback({
          message:
            payload?.message ??
            "Nie udało się utworzyć konta. Spróbuj ponownie.",
          tone: "error",
          showResend: payload?.code === "user_already_registered",
        });
        return;
      }

      if (checkoutRegistration && payload?.checkoutReady) {
        track("signup_submitted", { method: "password", requires_email_confirmation: false });
        redirectAfterAuth("/checkout");
        return;
      }

      setFeedback({
        message:
          payload?.message ??
          "Konto zostało utworzone. Sprawdź skrzynkę i kliknij link aktywacyjny.",
        tone: "success",
      });
      track("signup_submitted", {
        method: "password",
        requires_email_confirmation: true,
      });
    } catch (error) {
      track(mode === "login" ? "login_failed" : "signup_failed", {
        method: "password",
        reason: "unexpected_error",
      });
      const message =
        error instanceof Error
          ? categorizeAuthError(error).message
          : "Nie udało się ukończyć operacji. Spróbuj ponownie za chwilę.";
      setFeedback({ message, tone: "error" });
    } finally {
      setIsLoading(false);
    }
  }

  const feedbackToneClass =
    feedback?.tone === "success"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
      : feedback?.tone === "error"
        ? "border-destructive/30 bg-destructive/10 text-foreground"
        : "border-primary/20 bg-primary/10 text-muted-foreground";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!isLoading) handleSubmit();
      }}
      className="surface-panel gold-frame mx-auto w-full max-w-xl space-y-6 p-6 sm:p-8"
      noValidate
    >
      <div className="space-y-3">
        <span className="eyebrow">
          {mode === "login" ? "Logowanie" : "Rejestracja"}
        </span>
        <div>
          <h1 className="text-4xl text-foreground sm:text-5xl">
            {mode === "login" ? "Witaj ponownie" : "Załóż konto"}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">
            {mode === "login"
              ? "Zaloguj się, aby zobaczyć swoje zamówienia i pobrać pliki z biblioteki."
              : checkoutRegistration ? "Po utworzeniu konta przejdziesz do płatności. Adres e-mail potwierdzisz po zakupie, aby otworzyć bibliotekę." : "Konto pozwala pobierać pliki, śledzić zamówienia i wracać do zakupów w dowolnym momencie."}
          </p>
        </div>
      </div>

      {/* Hidden until the Google provider is actually configured in Supabase
          (Google Cloud OAuth client + provider enabled). With the provider
          off, the button dead-ends with a 400 — worse than no button. Flip
          NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true once credentials are in. */}
      {process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true" ? (
      <div className="space-y-3">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full"
          onClick={handleGoogleSignIn}
          disabled={
            isGoogleLoading ||
            isLoading ||
            (mode === "register" && !acceptedTerms)
          }
        >
          {isGoogleLoading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.52 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.72-4.95H1.27v3.11A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.28a7.21 7.21 0 0 1 0-4.56V6.61H1.27a12.01 12.01 0 0 0 0 10.78l4.01-3.11Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4.01 3.11C6.22 6.88 8.87 4.77 12 4.77Z"
              />
            </svg>
          )}
          {mode === "login" ? "Zaloguj się przez Google" : "Zarejestruj się przez Google"}
        </Button>

        <div className="flex items-center gap-3 py-1" aria-hidden>
          <span className="h-px flex-1 bg-border/70" />
          <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            albo e-mailem
          </span>
          <span className="h-px flex-1 bg-border/70" />
        </div>
      </div>
      ) : null}

      <div className="space-y-4">
        {mode === "register" && !checkoutRegistration ? (
          <label className="space-y-2" htmlFor="auth-full-name">
            <span className="text-sm font-medium text-foreground">Imię i nazwisko</span>
            <Input
              id="auth-full-name"
              name="fullName"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="np. Anna Kowalska"
              autoComplete="name"
              autoCapitalize="words"
              spellCheck={false}
            />
          </label>
        ) : null}

        <label className="space-y-2" htmlFor="auth-email">
          <span className="text-sm font-medium text-foreground">Adres e-mail</span>
          <Input
            id="auth-email"
            className={checkoutFieldClass}
            name="email"
            value={email}
            type="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="twoj@adres.pl"
            autoComplete="email"
            inputMode="email"
            spellCheck={false}
          />
        </label>

        <label className="space-y-2" htmlFor="auth-password">
          <span className="flex items-center justify-between gap-3 text-sm font-medium text-foreground">
            <span>Hasło</span>
            {mode === "login" ? (
              <Link
                href="/reset-hasla/zapomniane"
                className="font-normal text-primary underline-offset-4 hover:underline"
              >
                Nie pamiętasz hasła?
              </Link>
            ) : null}
          </span>
          <Input
            id="auth-password"
            className={checkoutFieldClass}
            name="password"
            value={password}
            type="password"
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Minimum 8 znaków"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </label>
      </div>

      {mode === "register" ? (
        <label className="flex items-start gap-3 text-sm leading-6 text-muted-foreground">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(event) => setAcceptedTerms(event.target.checked)}
            required
            className="mt-1 size-4 shrink-0 accent-[var(--color-foreground)]"
          />
          <span>
            Akceptuję{" "}
            <Link
              href="/regulamin"
              className="font-medium text-foreground underline underline-offset-2"
            >
              regulamin
            </Link>{" "}
            i potwierdzam zapoznanie się z{" "}
            <Link
              href="/polityka-prywatnosci"
              className="font-medium text-foreground underline underline-offset-2"
            >
              polityką prywatności
            </Link>
            .
          </span>
        </label>
      ) : null}

      <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
        {isLoading ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            {mode === "login" ? "Logowanie..." : "Tworzenie konta..."}
          </>
        ) : mode === "login" ? (
          "Zaloguj się"
        ) : (
          checkoutRegistration ? "Utwórz konto i kontynuuj" : "Utwórz konto"
        )}
      </Button>

      {feedback ? (
        <div
          className={`space-y-3 rounded-[1.4rem] border p-4 text-sm animate-in fade-in slide-in-from-top-1 duration-200 ${feedbackToneClass}`}
          role={feedback.tone === "error" ? "alert" : "status"}
          aria-live="polite"
        >
          <p>{feedback.message}</p>
          {feedback.showResend ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResendConfirmation}
              disabled={isResending}
            >
              {isResending ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Wysyłanie...
                </>
              ) : (
                "Wyślij link aktywacyjny ponownie"
              )}
            </Button>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
