"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Download, KeyRound, Loader2, Mail, ShieldCheck, Trash2, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  fullName: string;
  email: string;
  marketingEnabled: boolean;
  deletionPending: boolean;
  hasPasswordIdentity: boolean;
};

type Feedback = { tone: "success" | "error"; message: string } | null;

async function mutate(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = (await response.json().catch(() => null)) as
    | { message?: string }
    | null;
  if (!response.ok) throw new Error(payload?.message ?? "Nie udało się zapisać zmiany.");
  return payload?.message ?? "Zmiana została zapisana.";
}

export function AccountSettings({
  fullName: initialFullName,
  email,
  marketingEnabled: initialMarketing,
  deletionPending: initialDeletionPending,
  hasPasswordIdentity,
}: Props) {
  const [fullName, setFullName] = useState(initialFullName);
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [marketingEnabled, setMarketingEnabled] = useState(initialMarketing);
  const [deletionPending, setDeletionPending] = useState(initialDeletionPending);
  const [deletionPhrase, setDeletionPhrase] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function run(key: string, task: () => Promise<string>) {
    setBusy(key);
    setFeedback(null);
    try {
      setFeedback({ tone: "success", message: await task() });
    } catch (error) {
      setFeedback({
        tone: "error",
        message: error instanceof Error ? error.message : "Nie udało się zapisać zmiany.",
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section id="ustawienia" className="rounded-xl border border-border bg-background">
      <details className="group/account" open={deletionPending || undefined}>
        <summary className="flex cursor-pointer list-none items-center gap-4 p-5 sm:p-6 [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-offset-4">
          <ShieldCheck className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0 flex-1"><h2 className="text-xl font-medium text-foreground">Ustawienia konta</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">Profil, e-mail, hasło i prywatność</p></div>
          <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open/account:rotate-180" aria-hidden />
        </summary>
      <div id="ustawienia-konta" className="space-y-6 border-t border-border p-5 sm:p-6">

      {feedback ? (
        <div
          role={feedback.tone === "error" ? "alert" : "status"}
          className={
            feedback.tone === "success"
              ? "rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-900 dark:text-emerald-100"
              : "rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-foreground"
          }
        >
          {feedback.message}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <form
          className="rounded-[1.5rem] border border-border/70 bg-background/60 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            void run("profile", () =>
              mutate("/api/account/profile", "PATCH", { fullName }),
            );
          }}
        >
          <div className="mb-4 flex items-center gap-2 text-foreground">
            <UserRound className="size-5 text-primary" />
            <h3 className="text-lg">Dane profilu</h3>
          </div>
          <label className="space-y-2">
            <span className="text-sm text-muted-foreground">Imię i nazwisko</span>
            <Input value={fullName} onChange={(event) => setFullName(event.target.value)} />
          </label>
          <p className="mt-3 break-all text-xs text-muted-foreground">{email}</p>
          <Button className="mt-4" type="submit" disabled={busy !== null}>
            {busy === "profile" ? <Loader2 className="size-4 animate-spin" /> : null}
            Zapisz profil
          </Button>
        </form>

        <div className="rounded-[1.5rem] border border-border/70 bg-background/60 p-5">
          <div className="mb-4 flex items-center gap-2 text-foreground">
            <Mail className="size-5 text-primary" />
            <h3 className="text-lg">Wiadomości marketingowe</h3>
          </div>
          <label className="flex items-start gap-3 text-sm text-muted-foreground">
            <input
              type="checkbox"
              className="mt-1 size-4"
              checked={marketingEnabled}
              onChange={(event) => {
                const enabled = event.target.checked;
                setMarketingEnabled(enabled);
                void run("marketing", async () => {
                  try {
                    return await mutate("/api/account/marketing", "PATCH", { enabled });
                  } catch (error) {
                    setMarketingEnabled(!enabled);
                    throw error;
                  }
                });
              }}
            />
            <span>
              Chcę otrzymywać newsletter, wskazówki i oferty Templify. Maile o koncie i zakupach są niezależne od tej zgody.
            </span>
          </label>
        </div>

        <form
          className="rounded-[1.5rem] border border-border/70 bg-background/60 p-5 lg:col-span-2"
          onSubmit={(event) => {
            event.preventDefault();
            void run("email", async () => {
              const message = await mutate("/api/account/email", "PATCH", {
                newEmail,
                currentPassword: emailPassword,
              });
              setNewEmail("");
              setEmailPassword("");
              return message;
            });
          }}
        >
          <div className="mb-4 flex items-center gap-2 text-foreground">
            <Mail className="size-5 text-primary" />
            <h3 className="text-lg">Adres e-mail</h3>
          </div>
          <p className="mb-3 text-sm text-muted-foreground">
            Obecny adres: <span className="text-foreground">{email}</span>.
            Zmianę potwierdzisz osobno na starym i nowym adresie.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            <Input
              type="email"
              autoComplete="email"
              placeholder="Nowy adres e-mail"
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              required
            />
            {hasPasswordIdentity ? (
              <Input
                type="password"
                autoComplete="current-password"
                placeholder="Obecne hasło"
                value={emailPassword}
                onChange={(event) => setEmailPassword(event.target.value)}
                required
              />
            ) : null}
          </div>
          <Button className="mt-4" type="submit" disabled={busy !== null}>
            {busy === "email" ? <Loader2 className="size-4 animate-spin" /> : null}
            Rozpocznij zmianę
          </Button>
        </form>

        <form
          className="rounded-[1.5rem] border border-border/70 bg-background/60 p-5 lg:col-span-2"
          onSubmit={(event) => {
            event.preventDefault();
            void run("password", async () => {
              const message = await mutate("/api/account/password", "PATCH", {
                currentPassword,
                password,
                passwordConfirmation,
              });
              setCurrentPassword("");
              setPassword("");
              setPasswordConfirmation("");
              return message;
            });
          }}
        >
          <div className="mb-4 flex items-center gap-2 text-foreground">
            <KeyRound className="size-5 text-primary" />
            <h3 className="text-lg">Hasło</h3>
          </div>
          {hasPasswordIdentity ? (
            <>
              <div className="grid gap-3 md:grid-cols-3">
                <Input type="password" autoComplete="current-password" placeholder="Obecne hasło" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
                <Input type="password" autoComplete="new-password" placeholder="Nowe hasło" value={password} onChange={(e) => setPassword(e.target.value)} />
                <Input type="password" autoComplete="new-password" placeholder="Powtórz nowe hasło" value={passwordConfirmation} onChange={(e) => setPasswordConfirmation(e.target.value)} />
              </div>
              <Button className="mt-4" type="submit" disabled={busy !== null}>Zmień hasło</Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Logujesz się przez Google. Jeśli chcesz ustawić hasło, skorzystaj z{" "}
              <Link className="text-primary underline" href="/reset-hasla/zapomniane">bezpiecznego resetu</Link>.
            </p>
          )}
        </form>

        <div className="rounded-[1.5rem] border border-border/70 bg-background/60 p-5">
          <div className="mb-3 flex items-center gap-2 text-foreground">
            <Download className="size-5 text-primary" />
            <h3 className="text-lg">Kopia danych</h3>
          </div>
          <p className="text-sm text-muted-foreground">Pobierz profil, zakupy, bibliotekę, zgody i zgłoszenia w pliku JSON.</p>
          <Button className="mt-4" variant="outline" render={<a href="/api/account/export" />}>Pobierz moje dane</Button>
        </div>

        <div className="rounded-[1.5rem] border border-destructive/30 bg-destructive/5 p-5">
          <div className="mb-3 flex items-center gap-2 text-foreground">
            <Trash2 className="size-5 text-destructive" />
            <h3 className="text-lg">Usunięcie konta</h3>
          </div>
          {deletionPending ? (
            <>
              <p className="text-sm text-muted-foreground">Wniosek jest aktywny. Możesz anulować go przed rozpoczęciem realizacji.</p>
              <Button className="mt-4" variant="outline" onClick={() => void run("delete", async () => {
                const message = await mutate("/api/account/deletion", "DELETE");
                setDeletionPending(false);
                return message;
              })}>Anuluj wniosek</Button>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">Wpisz „USUŃ KONTO”. Zachowujemy wymagane prawem dokumenty księgowe, a pozostałe dane usuwamy lub anonimizujemy.</p>
              <Input className="mt-3" value={deletionPhrase} onChange={(e) => setDeletionPhrase(e.target.value)} placeholder="USUŃ KONTO" />
              <Button className="mt-4" variant="outline" disabled={busy !== null} onClick={() => void run("delete", async () => {
                const message = await mutate("/api/account/deletion", "POST", { confirmation: deletionPhrase });
                setDeletionPending(true);
                setDeletionPhrase("");
                return message;
              })}>Złóż wniosek</Button>
            </>
          )}
        </div>
      </div>
      </div>
      </details>
    </section>
  );
}
