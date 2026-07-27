import Link from "next/link";
import { AlertTriangle, CheckCircle2, Mail } from "lucide-react";

import { AdminStatusNotice } from "@/components/admin/admin-status-notice";
import { AdminSubmitButton } from "@/components/admin/admin-submit-button";
import { EmptyState } from "@/components/shared/empty-state";
import {
  emailNeedsAttention,
  getEmailOperationsSnapshot,
  isCriticalCustomerEmail,
} from "@/lib/email/operations";
import { formatAdminDate } from "@/lib/format";

import { resendEmailAction } from "./actions";

type AdminEmailPageProps = {
  searchParams: Promise<{
    type?: string;
    message?: string;
    filter?: string;
  }>;
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Oczekuje",
  sending: "Wysyłanie",
  sent: "Wysłano",
  delivered: "Dostarczono",
  delayed: "Opóźniono",
  failed: "Błąd",
  bounced: "Odrzucono",
  complained: "Spam",
  suppressed: "Zablokowano",
  cancelled: "Anulowano",
};

export default async function AdminEmailPage({
  searchParams,
}: AdminEmailPageProps) {
  const [snapshot, status] = await Promise.all([
    getEmailOperationsSnapshot(),
    searchParams,
  ]);
  const onlyAttention = status.filter === "uwaga";
  const messages = onlyAttention
    ? snapshot.messages.filter((message) => emailNeedsAttention(message))
    : snapshot.messages;
  const deliveredCount = snapshot.messages.filter(
    (message) => message.status === "delivered",
  ).length;

  return (
    <div className="space-y-6">
      <AdminStatusNotice
        type={status.type ?? (snapshot.error ? "error" : undefined)}
        message={status.message ?? snapshot.error ?? undefined}
      />

      <section className="grid gap-4 md:grid-cols-3">
        <div className="surface-panel space-y-2 p-5">
          <Mail className="size-5 text-primary" />
          <p className="text-3xl font-semibold tabular-nums">
            {snapshot.messages.length}
          </p>
          <p className="text-sm text-muted-foreground">
            ostatnich wiadomości w kolejce
          </p>
        </div>
        <div className="surface-panel space-y-2 p-5">
          <CheckCircle2 className="size-5 text-emerald-500" />
          <p className="text-3xl font-semibold tabular-nums">
            {deliveredCount}
          </p>
          <p className="text-sm text-muted-foreground">
            potwierdzonych jako dostarczone
          </p>
        </div>
        <div
          className={`surface-panel space-y-2 p-5 ${
            snapshot.attentionCount > 0
              ? "border-amber-500/40 bg-amber-500/8"
              : ""
          }`}
        >
          <AlertTriangle className="size-5 text-amber-500" />
          <p className="text-3xl font-semibold tabular-nums">
            {snapshot.attentionCount}
          </p>
          <p className="text-sm text-muted-foreground">
            wymaga uwagi, w tym {snapshot.criticalAttentionCount} zakupowych
          </p>
        </div>
      </section>

      <section className="surface-panel space-y-4 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow">Dostawa wiadomości</span>
            <h2 className="mt-2 text-2xl text-foreground">
              Historia i ponowienia
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              „Wymaga uwagi” obejmuje błędy oraz wiadomości bez potwierdzenia
              dostawy przez ponad 30 minut.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/admin/maile"
              className="rounded-full border border-border/70 px-4 py-2 text-sm text-muted-foreground transition hover:text-foreground"
            >
              Wszystkie
            </Link>
            <Link
              href="/admin/maile?filter=uwaga"
              className="rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-foreground"
            >
              Wymagają uwagi
            </Link>
          </div>
        </div>

        {messages.length === 0 ? (
          <EmptyState
            badge="Maile"
            title={
              onlyAttention
                ? "Brak wiadomości wymagających uwagi"
                : "Kolejka wiadomości jest pusta"
            }
            description={
              onlyAttention
                ? "Wiadomości transakcyjne mają prawidłowy stan dostawy."
                : "Pierwsze wiadomości pojawią się po rejestracji, zakupie lub zgłoszeniu klienta."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead>
                <tr className="border-b border-border/70 text-xs uppercase tracking-[0.16em] text-muted-foreground">
                  <th className="px-3 py-3 font-medium">Wiadomość</th>
                  <th className="px-3 py-3 font-medium">Odbiorca</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Próby</th>
                  <th className="px-3 py-3 font-medium">Utworzono</th>
                  <th className="px-3 py-3 font-medium">Akcja</th>
                </tr>
              </thead>
              <tbody>
                {messages.map((email) => {
                  const needsAttention = emailNeedsAttention(email);
                  const critical = isCriticalCustomerEmail(email.message_type);

                  return (
                    <tr
                      key={email.id}
                      className={`border-b border-border/50 align-top ${
                        needsAttention ? "bg-amber-500/5" : ""
                      }`}
                    >
                      <td className="px-3 py-4">
                        <p className="font-medium text-foreground">
                          {email.subject}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {email.message_type}
                          {critical ? " · zakup / płatność" : ""}
                        </p>
                        {email.last_error ? (
                          <p className="mt-2 max-w-md text-xs text-destructive">
                            {email.last_error}
                          </p>
                        ) : null}
                        <div className="mt-2 flex gap-3 text-xs">
                          {email.order_id ? (
                            <Link
                              href="/admin/zamowienia"
                              className="text-primary hover:underline"
                            >
                              Zamówienie
                            </Link>
                          ) : null}
                          {email.support_request_id ? (
                            <Link
                              href="/admin/zgloszenia"
                              className="text-primary hover:underline"
                            >
                              Zgłoszenie
                            </Link>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-4 text-muted-foreground">
                        {email.recipient_email}
                      </td>
                      <td className="px-3 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-1 text-xs ${
                            needsAttention
                              ? "border-amber-500/30 bg-amber-500/10 text-foreground"
                              : "border-border/70 text-muted-foreground"
                          }`}
                        >
                          {STATUS_LABELS[email.status] ?? email.status}
                        </span>
                      </td>
                      <td className="px-3 py-4 tabular-nums text-muted-foreground">
                        {email.attempts}/{email.max_attempts}
                      </td>
                      <td className="px-3 py-4 text-xs text-muted-foreground">
                        {formatAdminDate(email.created_at)}
                      </td>
                      <td className="px-3 py-4">
                        <form action={resendEmailAction}>
                          <input
                            type="hidden"
                            name="outboxId"
                            value={email.id}
                          />
                          <AdminSubmitButton
                            idleLabel="Wyślij ponownie"
                            pendingLabel="Wysyłanie…"
                            variant="outline"
                            className="gap-2"
                          />
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
