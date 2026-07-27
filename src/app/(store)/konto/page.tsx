import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleAlert, Receipt } from "lucide-react";

import { AccountQuickLinks } from "@/components/account/account-quick-links";
import { AccountSettings } from "@/components/account/account-settings";
import { ContinueReadingHero } from "@/components/account/continue-reading-hero";
import { PushNotificationsCard } from "@/components/account/push-notifications-card";
import { LogoutButton } from "@/components/auth/logout-button";
import { EmptyState } from "@/components/shared/empty-state";
import { env } from "@/lib/env";
import {
  formatCurrency,
  formatOrderNumber,
  formatOrderStatus,
  formatShortDate,
} from "@/lib/format";
import { getCurrentProfile, getCurrentUser } from "@/lib/session";
import {
  getAccountSnapshot,
  getCustomerLibrarySnapshot,
} from "@/lib/supabase/store";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Konto",
  robots: {
    index: false,
    follow: false,
  },
};

type AccountPageProps = {
  searchParams: Promise<{
    denied?: string;
  }>;
};

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const user = await getCurrentUser();
  const resolvedSearchParams = await searchParams;

  if (!user) {
    redirect("/logowanie");
  }

  const [profile, snapshot, library] = await Promise.all([
    getCurrentProfile(),
    getAccountSnapshot(user.id),
    getCustomerLibrarySnapshot(user.id),
  ]);

  if (!profile || !snapshot) {
    return (
      <div className="shell section-space">
        <EmptyState
          icon={CircleAlert}
          badge="Konto użytkownika"
          title="Nie udało się pobrać profilu"
          description="Nie udało się wczytać Twojego profilu. Odśwież stronę lub zaloguj się ponownie. Jeśli problem wróci, napisz do nas na kontakt@templify.pl."
          action={{ href: "/produkty", label: "Wróć do sklepu" }}
          secondaryAction={{ href: "/kontakt", label: "Napisz do nas" }}
        />
      </div>
    );
  }

  const admin = createSupabaseAdminClient();
  const [marketingResult, deletionResult] = admin
    ? await Promise.all([
        admin
          .from("newsletter_subscribers")
          .select("consent, unsubscribed_at")
          .eq("email", profile.email.toLowerCase())
          .maybeSingle(),
        admin
          .from("account_deletion_requests")
          .select("id")
          .eq("user_id", user.id)
          .in("status", ["requested", "processing"])
          .maybeSingle(),
      ])
    : [{ data: null }, { data: null }];

  return (
    <div className="shell section-space space-y-6">
      <ContinueReadingHero items={library.items} />

      <section id="profil" className="surface-panel space-y-6 p-6 sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <span className="eyebrow">Konto</span>
            <div>
              <h1 className="text-4xl text-foreground sm:text-5xl">
                {profile.full_name ?? "Twoje konto"}
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
                Tutaj znajdziesz bibliotekę produktów, historię zamówień i podstawowe informacje o
                koncie. To jest Twoje główne miejsce po zakupie.
              </p>
            </div>
          </div>
          <LogoutButton />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <article className="rounded-[1.5rem] border border-border/70 bg-background/60 p-5">
            <p className="text-xs uppercase tracking-[0.22em] text-primary/75">E-mail</p>
            <p className="mt-3 break-all text-lg text-foreground">{profile.email}</p>
          </article>
          <article className="rounded-[1.5rem] border border-border/70 bg-background/60 p-5">
            <p className="text-xs uppercase tracking-[0.22em] text-primary/75">Rola</p>
            <p className="mt-3 text-lg text-foreground">{profile.role}</p>
          </article>
          <article className="rounded-[1.5rem] border border-border/70 bg-background/60 p-5">
            <p className="text-xs uppercase tracking-[0.22em] text-primary/75">Biblioteka</p>
            <p className="mt-3 text-lg text-foreground">{snapshot.libraryCount} pozycji</p>
          </article>
        </div>

        <AccountQuickLinks
          libraryCount={snapshot.libraryCount}
          orderCount={snapshot.orders.length}
          email={profile.email}
        />

        {resolvedSearchParams.denied ? (
          <div className="rounded-[1.4rem] border border-primary/20 bg-primary/10 p-4 text-sm text-muted-foreground">
            To konto nie ma uprawnień administracyjnych. Jeśli uważasz, że to pomyłka, napisz do
            nas na kontakt@templify.pl.
          </div>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <Link
            href="/biblioteka"
            className="rounded-full border border-primary/30 bg-primary/12 px-5 py-3 text-sm font-semibold text-foreground transition hover:bg-primary/18"
          >
            Przejdź do biblioteki
          </Link>
          {profile.role === "admin" ? (
            <Link
              href="/admin"
              className="rounded-full border border-border/70 bg-background/60 px-5 py-3 text-sm font-semibold text-foreground transition hover:border-primary/30"
            >
              Otwórz panel admina
            </Link>
          ) : null}
        </div>
      </section>

      <PushNotificationsCard vapidPublicKey={env.vapidPublicKey} />

      <AccountSettings
        fullName={profile.full_name ?? ""}
        email={profile.email}
        marketingEnabled={Boolean(
          marketingResult.data?.consent &&
            !marketingResult.data?.unsubscribed_at,
        )}
        deletionPending={Boolean(deletionResult.data)}
        hasPasswordIdentity={Boolean(
          user.identities?.some((identity) => identity.provider === "email"),
        )}
      />

      <section id="zamowienia" className="surface-panel space-y-5 p-6">
        <div className="space-y-2">
          <h2 className="text-2xl text-foreground">Ostatnie zamówienia</h2>
          <p className="text-sm text-muted-foreground">
            Każde zakończone zamówienie pojawia się tutaj automatycznie razem z historią płatności
            i dostępem do produktów w bibliotece.
          </p>
        </div>

        {snapshot.orders.length === 0 ? (
          <EmptyState
            icon={Receipt}
            badge="Brak zamówień"
            title="Nie masz jeszcze żadnych zamówień"
            description="Po pierwszym zakupie historia zamówień pojawi się tutaj, a pliki trafią prosto do Twojej biblioteki."
            action={{ href: "/produkty", label: "Przeglądaj katalog" }}
            secondaryAction={{ href: "/test", label: "Zrób test dopasowania" }}
          />
        ) : (
          <div className="grid gap-3">
            {snapshot.orders.map((order) => (
              <Link
                key={order.id}
                href={`/konto/zamowienia/${order.id}`}
                className="group rounded-[1.4rem] border border-border/70 bg-background/60 px-4 py-4 transition hover:border-primary/30 hover:bg-background/80"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-lg text-foreground">
                      {formatOrderNumber(order.id, order.created_at)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {formatShortDate(order.created_at)}
                    </p>
                  </div>
                  <div className="shrink-0 text-sm sm:text-right">
                    <p className="text-foreground">{formatCurrency(order.total)}</p>
                    <p className="text-primary">
                      {formatOrderStatus(order.status)} · Szczegóły
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
