import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Wypisz się z newslettera",
  robots: { index: false, follow: false },
};

type PageProps = {
  searchParams: Promise<{
    token?: string;
    status?: string;
  }>;
};

export default async function NewsletterUnsubscribePage({
  searchParams,
}: PageProps) {
  const { token, status } = await searchParams;

  return (
    <main className="site-container py-12 sm:py-20">
      <section className="surface-panel mx-auto max-w-xl space-y-6 p-6 sm:p-10">
        <div className="space-y-3">
          <span className="eyebrow">Newsletter Templify</span>
          <h1 className="text-3xl text-foreground sm:text-4xl">
            {status === "success"
              ? "Adres został wypisany"
              : "Wypisz się z newslettera"}
          </h1>
          <p className="text-sm leading-7 text-muted-foreground">
            {status === "success"
              ? "Nie będziemy już wysyłać na ten adres wiadomości marketingowych. Maile dotyczące konta i zamówień nadal mogą przychodzić."
              : "Po potwierdzeniu przestaniemy wysyłać wiadomości marketingowe. Nie musisz się logować ani podawać adresu ponownie."}
          </p>
        </div>

        {status === "success" ? (
          <Button render={<Link href="/" />}>Wróć na templify.pl</Button>
        ) : token ? (
          <form action="/api/newsletter/unsubscribe" method="post">
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="redirect" value="1" />
            <Button type="submit">Potwierdź wypisanie</Button>
          </form>
        ) : (
          <div className="rounded-2xl border border-border/70 bg-background/70 p-5 text-sm text-muted-foreground">
            Link jest niepełny. Otwórz ponownie przycisk „Wypisz się” z
            otrzymanej wiadomości.
          </div>
        )}
      </section>
    </main>
  );
}
