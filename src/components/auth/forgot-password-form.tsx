"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { passwordResetRequestSchema } from "@/lib/validations/auth";

type Feedback = {
  message: string;
  tone: "error" | "success";
};

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit() {
    setFeedback(null);
    const parsed = passwordResetRequestSchema.safeParse({ email });

    if (!parsed.success) {
      setFeedback({
        message: parsed.error.issues[0]?.message ?? "Podaj poprawny adres e-mail.",
        tone: "error",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: parsed.data.email }),
      });
      const result = (await response.json().catch(() => null)) as
        | { message?: string }
        | null;

      if (!response.ok) {
        setFeedback({
          message:
            result?.message ??
            "Nie udało się wysłać linku. Spróbuj ponownie za chwilę.",
          tone: "error",
        });
        return;
      }

      setFeedback({
        message:
          result?.message ??
          "Jeśli konto z tym adresem istnieje, wysłaliśmy link do ustawienia nowego hasła.",
        tone: "success",
      });
    } catch {
      setFeedback({
        message: "Nie udało się wysłać linku. Spróbuj ponownie za chwilę.",
        tone: "error",
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!isLoading) void handleSubmit();
      }}
      className="surface-panel gold-frame mx-auto w-full max-w-xl space-y-6 p-6 sm:p-8"
      noValidate
    >
      <div className="space-y-3">
        <span className="eyebrow">Odzyskiwanie konta</span>
        <div>
          <h1 className="text-4xl text-foreground sm:text-5xl">
            Ustaw nowe hasło
          </h1>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">
            Podaj adres użyty przy rejestracji. Wyślemy jednorazowy link do
            bezpiecznego ustawienia nowego hasła.
          </p>
        </div>
      </div>

      <label className="space-y-2" htmlFor="reset-email">
        <span className="text-sm font-medium text-foreground">Adres e-mail</span>
        <Input
          id="reset-email"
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

      <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
        {isLoading ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Wysyłanie...
          </>
        ) : (
          "Wyślij link do resetu"
        )}
      </Button>

      {feedback ? (
        <div
          className={
            feedback.tone === "success"
              ? "rounded-[1.4rem] border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200"
              : "rounded-[1.4rem] border border-destructive/30 bg-destructive/10 p-4 text-sm text-foreground"
          }
          role={feedback.tone === "error" ? "alert" : "status"}
          aria-live="polite"
        >
          {feedback.message}
        </div>
      ) : null}

      <p className="text-center text-sm text-muted-foreground">
        Pamiętasz hasło?{" "}
        <Link
          href="/logowanie"
          className="font-medium text-foreground underline underline-offset-4"
        >
          Wróć do logowania
        </Link>
      </p>
    </form>
  );
}
