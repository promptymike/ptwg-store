"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { passwordUpdateSchema } from "@/lib/validations/auth";

type Feedback = {
  message: string;
  tone: "error" | "success";
};

export function PasswordResetForm() {
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  async function handleSubmit() {
    setFeedback(null);
    const parsed = passwordUpdateSchema.safeParse({
      password,
      passwordConfirmation,
    });

    if (!parsed.success) {
      setFeedback({
        message:
          parsed.error.issues[0]?.message ?? "Sprawdź wpisane hasła.",
        tone: "error",
      });
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setFeedback({
        message: "Zmiana hasła jest chwilowo niedostępna. Spróbuj ponownie.",
        tone: "error",
      });
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: parsed.data.password,
      });

      if (error) {
        setFeedback({
          message:
            error.code === "same_password"
              ? "Nowe hasło musi różnić się od obecnego."
              : "Link wygasł albo nie można już go użyć. Poproś o nowy link.",
          tone: "error",
        });
        return;
      }

      await fetch("/api/auth/password-reset/complete", {
        method: "POST",
      }).catch(() => null);
      setPassword("");
      setPasswordConfirmation("");
      setIsComplete(true);
      setFeedback({
        message: "Hasło zostało zmienione. Twoje konto jest gotowe.",
        tone: "success",
      });
    } catch {
      setFeedback({
        message: "Nie udało się zmienić hasła. Spróbuj ponownie.",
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
        if (!isLoading && !isComplete) void handleSubmit();
      }}
      className="surface-panel gold-frame mx-auto w-full max-w-xl space-y-6 p-6 sm:p-8"
      noValidate
    >
      <div className="space-y-3">
        <span className="eyebrow">Bezpieczeństwo konta</span>
        <div>
          <h1 className="text-4xl text-foreground sm:text-5xl">
            Wybierz nowe hasło
          </h1>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">
            Użyj co najmniej 8 znaków. Po zapisaniu możesz od razu wrócić do
            swojej biblioteki.
          </p>
        </div>
      </div>

      {!isComplete ? (
        <div className="space-y-4">
          <label className="space-y-2" htmlFor="new-password">
            <span className="text-sm font-medium text-foreground">
              Nowe hasło
            </span>
            <Input
              id="new-password"
              name="password"
              value={password}
              type="password"
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              placeholder="Minimum 8 znaków"
            />
          </label>

          <label className="space-y-2" htmlFor="new-password-confirmation">
            <span className="text-sm font-medium text-foreground">
              Powtórz nowe hasło
            </span>
            <Input
              id="new-password-confirmation"
              name="passwordConfirmation"
              value={passwordConfirmation}
              type="password"
              onChange={(event) => setPasswordConfirmation(event.target.value)}
              autoComplete="new-password"
              placeholder="Wpisz hasło ponownie"
            />
          </label>
        </div>
      ) : null}

      {!isComplete ? (
        <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Zapisywanie...
            </>
          ) : (
            "Zapisz nowe hasło"
          )}
        </Button>
      ) : (
        <Button
          size="lg"
          className="w-full"
          render={<Link href="/biblioteka" />}
        >
          <CheckCircle2 className="size-4" />
          Przejdź do biblioteki
        </Button>
      )}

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
    </form>
  );
}
