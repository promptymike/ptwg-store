import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { getCategoryPath } from "@/lib/category-routes";
import type { CategoryHighlight } from "@/types/store";
import { LandingIcon, type LandingIconKind } from "@/components/sections/landing-icon";

const categoryIcons: Record<string, LandingIconKind> = {
  "Finanse osobiste": "wallet", "Zdrowie i dieta": "health", "Fitness i ruch": "fitness",
  "Macierzyństwo i rodzina": "family", "Produktywność i czas": "time",
  "Mindset i rozwój osobisty": "growth", "Praca i kariera": "work",
};

function ebookCount(count: number) {
  const lastTwo = count % 100;
  if (count === 1) return "1 e-book";
  const label = count % 10 >= 2 && count % 10 <= 4 && !(lastTwo >= 12 && lastTwo <= 14) ? "e-booki" : "e-booków";
  return `${count} ${label}`;
}

export function CatalogSection({ categories, categoryProductCounts = {} }: { categories: CategoryHighlight[]; categoryProductCounts?: Record<string, number> }) {
  return (
    <section id="use-cases" className="shell section-space scroll-mt-24">
      <div className="grid gap-8 lg:grid-cols-[.65fr_1.35fr] lg:gap-16">
        <div>
          <h2 className="text-3xl font-semibold sm:text-4xl">Znajdź swój temat.</h2>
          <p className="mt-4 max-w-sm text-base leading-7 text-muted-foreground">Wolisz zacząć od lektury? Wybierz e-book z obszaru, który Cię interesuje.</p>
        </div>
        <div className="grid gap-x-8 sm:grid-cols-2">
          {categories.map((category, index) => (
            <Link key={category.slug} href={getCategoryPath(category.title)} className="group flex min-h-24 items-center justify-between gap-4 border-b border-border py-5">
              <LandingIcon kind={categoryIcons[category.title] ?? "book"} tone={index % 3 === 1 ? "peach" : index % 3 === 2 ? "lavender" : "sage"} />
              <div className="landing-topic-label"><h3 className="text-base font-semibold tracking-normal group-hover:underline underline-offset-4">{category.title}</h3><p className="mt-1 text-sm text-muted-foreground">{ebookCount(categoryProductCounts[category.title] ?? 0)}</p></div>
              <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
