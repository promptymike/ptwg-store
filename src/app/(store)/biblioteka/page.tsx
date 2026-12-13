import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ArrowUpRight, Download, LibraryBig } from "lucide-react";

import { LibraryGrid } from "@/components/account/library-grid";
import { LibraryRecommendations } from "@/components/account/library-recommendations";
import { ReadingStreakBadge } from "@/components/account/reading-streak-badge";
import { StreakRewardCard } from "@/components/account/streak-reward-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getInteractivePlanner, interactivePlanners } from "@/data/interactive-planners";
import { getCurrentUser } from "@/lib/session";
import {
  getCustomerLibrarySnapshot,
  getOwnedProductIds,
  getStoreProducts,
} from "@/lib/supabase/store";

export const metadata: Metadata = {
  title: "Biblioteka",
  robots: {
    index: false,
    follow: false,
  },
};

type LibraryPageProps = {
  searchParams: Promise<{
    type?: string;
    message?: string;
  }>;
};

function LibraryNotice({
  type,
  message,
}: {
  type?: string;
  message?: string;
}) {
  if (!type || !message) {
    return null;
  }

  const isSuccess = type === "success";

  return (
    <div
      className={`rounded-[1.4rem] border p-4 text-sm ${
        isSuccess
          ? "border-primary/20 bg-primary/10 text-muted-foreground"
          : "border-destructive/30 bg-destructive/10 text-foreground"
      }`}
    >
      {message}
    </div>
  );
}

export default async function LibraryPage({ searchParams }: LibraryPageProps) {
  const [user, status] = await Promise.all([getCurrentUser(), searchParams]);

  if (!user) {
    redirect("/logowanie?next=/biblioteka");
  }

  const snapshot = await getCustomerLibrarySnapshot(user.id);
  const planners = snapshot.items.flatMap(item => {
    const planner = getInteractivePlanner(item.slug);
    return planner && planner.id === item.productId ? [planner] : [];
  });
  const files = snapshot.items.filter(item => !planners.some(planner => planner.id === item.productId));
  const finance = planners.find(planner => planner.slug === "planer-finansow");
  const others = planners.filter(planner => planner !== finance);

  if (!snapshot.error && planners.length) {
    return (
      <div className="shell space-y-8 py-8 sm:py-12">
        <LibraryNotice type={status.type} message={status.message} />
        <h1 className="text-4xl font-semibold sm:text-5xl">Moja biblioteka</h1>
        {finance && (
          <section aria-label="Planer Finansów" className="grid items-center gap-6 overflow-hidden rounded-xl border border-border bg-secondary p-5 sm:p-8 lg:grid-cols-[2fr_3fr]">
            <div className="space-y-4">
              <h2 className="text-3xl font-semibold">{finance.name}</h2>
              <p className="max-w-sm leading-relaxed text-muted-foreground">
                Zapisz wydatek i sprawdź, ile zostało w budżecie na ten miesiąc.
              </p>
              <Link prefetch={false} href="/narzedzia/planer-finansow"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary/90 sm:w-auto">
                Otwórz Planer Finansów <ArrowUpRight size={17} aria-hidden />
              </Link>
            </div>
            <figure className="min-w-0">
              <Image src="/finance-owned/planer-finansow-card-v2.png" alt="Przegląd z prognozą i podsumowaniem miesiąca"
                width={1204} height={439} unoptimized loading="eager" className="w-full rounded-lg border border-border" />
              <figcaption className="mt-2 text-center text-xs text-muted-foreground">Widok na przykładowych danych</figcaption>
            </figure>
          </section>
        )}
        {others.length > 0 && <section aria-label="Planery" className="grid gap-4 sm:grid-cols-2">
          {others.map(planner => <div key={planner.id} className="space-y-3 rounded-xl border border-border bg-card p-5">
            <h2 className="text-2xl font-semibold">{planner.name}</h2>
            <p className="text-muted-foreground">{planner.tagline}</p>
            <Button render={<Link prefetch={false} href={`/narzedzia/${planner.slug}`} />}>Otwórz planer</Button>
          </div>)}
        </section>}
        {files.length > 0 && <section className="space-y-5">
          <h2 className="text-2xl font-semibold">E-booki i pliki</h2>
          <ReadingStreakBadge />
          <StreakRewardCard />
          <LibraryGrid items={files} />
        </section>}
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" render={<Link href="/konto" />}>Wróć do konta</Button>
          <Button variant="outline" render={<Link href="/planery" />}>Przeglądaj katalog</Button>
        </div>
      </div>
    );
  }

  const [allProducts, ownedProductIds] = await Promise.all([
    getStoreProducts(),
    getOwnedProductIds(user.id),
  ]);

  // Recommend up to 3 unowned products from the buyer's strongest
  // category (= category they own the most of). Falls back to curated
  // products when the library is too small to derive a top category.
  const ownedProducts = allProducts.filter((p) => ownedProductIds.has(p.id));
  const categoryCounts = new Map<string, number>();
  for (const owned of ownedProducts) {
    categoryCounts.set(
      owned.category,
      (categoryCounts.get(owned.category) ?? 0) + 1,
    );
  }
  const topCategory =
    [...categoryCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  const recommendations = topCategory
    ? allProducts
        .filter(
          (p) => p.category === topCategory && !ownedProductIds.has(p.id),
        )
        .slice(0, 3)
    : [];

  if (recommendations.length < 3) {
    const seen = new Set([
      ...recommendations.map((r) => r.id),
      ...ownedProductIds,
    ]);
    const filler = allProducts
      .filter((p) => !seen.has(p.id) && p.featured)
      .slice(0, 3 - recommendations.length);
    recommendations.push(...filler);
  }

  if (snapshot.error) {
    return (
      <div className="shell section-space space-y-6">
        <LibraryNotice type={status.type} message={status.message} />
        <EmptyState
          icon={LibraryBig}
          badge="Moja biblioteka"
          title="Nie udało się wczytać biblioteki"
          description="Nie mogliśmy pobrać Twoich zakupionych produktów. Odśwież stronę lub spróbuj ponownie za chwilę."
          action={{ href: "/produkty", label: "Przejdź do katalogu" }}
          secondaryAction={{ href: "/kontakt", label: "Napisz do nas" }}
        />
      </div>
    );
  }

  if (snapshot.items.length === 0) {
    return (
      <div className="shell section-space space-y-6">
        <LibraryNotice type={status.type} message={status.message} />
        <EmptyState
          icon={LibraryBig}
          badge="Moja biblioteka"
          title="Twoja biblioteka czeka na pierwszy produkt"
          description="Po zakupie interaktywny planer lub e-book pojawi się tutaj automatycznie i będzie przypisany do Twojego konta."
          action={{ href: "/planery", label: "Wybierz pierwszy planer" }}
          secondaryAction={{ href: "/test", label: "Zrób test dopasowania" }}
        />
      </div>
    );
  }

  return (
    <div className="shell section-space space-y-6">
      <LibraryNotice type={status.type} message={status.message} />

      <section className="surface-panel overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <span className="eyebrow">Moja biblioteka</span>
            <div>
              <h1 className="text-4xl text-foreground sm:text-5xl">Twoje zakupione produkty</h1>
              <p className="mt-3 max-w-3xl text-sm text-muted-foreground sm:text-base">
                Wszystkie kupione pliki, aktualizacje i szybki powrót do kart produktów masz w
                jednym miejscu. Tylko zalogowane konto z zakupem widzi te materiały.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:max-w-md">
            <div className="rounded-[1.4rem] border border-border/70 bg-background/60 px-5 py-5">
              <p className="text-[11px] uppercase tracking-[0.22em] text-primary/75">Pozycje</p>
              <p className="mt-3 text-2xl text-foreground">{snapshot.items.length}</p>
            </div>
            <div className="rounded-[1.4rem] border border-border/70 bg-background/60 px-5 py-5">
              <p className="text-[11px] uppercase tracking-[0.22em] text-primary/75">
                Gotowe do użycia
              </p>
              <p className="mt-3 text-2xl text-foreground">
                {snapshot.items.filter(
                  (item) =>
                    item.filePath ||
                    interactivePlanners.some(
                      (planner) => planner.id === item.productId,
                    ),
                ).length}
              </p>
            </div>
            <div className="sm:col-span-2">
              <ReadingStreakBadge />
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Badge variant="outline" className="border-primary/20 bg-primary/10 text-primary">
            <LibraryBig className="mr-2 size-3.5" />
            Konto chroni dostęp do Twoich plików
          </Badge>
          <Badge variant="outline" className="border-border/70 bg-background/60 text-foreground">
            <Download className="mr-2 size-3.5" />
            Pobranie działa tylko dla zakupionych produktów
          </Badge>
        </div>
      </section>

      <StreakRewardCard />

      <div className="flex flex-wrap gap-3">
        <Button variant="outline" render={<Link href="/konto" />}>
          Wróć do konta
        </Button>
        <Button variant="outline" render={<Link href="/produkty" />}>
          Przeglądaj katalog
        </Button>
      </div>

      <LibraryGrid items={snapshot.items} />

      <LibraryRecommendations
        recommendations={recommendations}
        ownedProductIds={ownedProductIds}
        topCategory={topCategory}
      />
    </div>
  );
}
