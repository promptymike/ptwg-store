import Link from "next/link";
import { ArrowRight, ChartNoAxesCombined } from "lucide-react";
import { getInteractivePlanner } from "@/data/interactive-planners";

const financeTags = new Set([
  "finanse osobiste", "planer finansów", "budżet domowy", "budżet dla par", "wspólne finanse",
  "wydatki domowe", "kategorie wydatków", "kontrola wydatków", "budżet miesięczny",
  "wydatki nieregularne", "cele oszczędnościowe", "nieregularne dochody", "oszczędzanie",
]);

export function isFinanceArticle(tags: string[], ids: string[], products: { slug: string; category: string }[]) {
  const planner = getInteractivePlanner("planer-finansow");
  const normalize = (text: string) => text.trim().toLocaleLowerCase("pl-PL");
  return (planner && ids.includes(planner.id)) ||
    products.some(p => p.slug === "planer-finansow" || normalize(p.category) === "finanse osobiste") ||
    tags.some(tag => financeTags.has(normalize(tag)));
}

export function FinanceArticleCta() {
  const planner = getInteractivePlanner("planer-finansow");
  if (!planner) return null;
  return (
    <aside aria-label="Planer Finansów" className="rounded-xl border border-border bg-secondary p-6 sm:p-9">
      <div className="flex items-center gap-2 text-sm font-semibold text-primary">
        <ChartNoAxesCombined size={19} aria-hidden /> Planer Finansów
      </div>
      <h2 className="mt-4 text-3xl font-semibold leading-tight sm:text-4xl">Ile wydasz do końca miesiąca?</h2>
      <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
        Planer Finansów — <strong className="text-foreground">{planner.price} zł jednorazowo</strong>, bez abonamentu i bez podawania haseł do banku.
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link prefetch={false} href="/planery/planer-finansow/demo"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90">
          Sprawdź darmowe demo <ArrowRight size={17} aria-hidden />
        </Link>
        <Link prefetch={false} href="/"
          className="inline-flex min-h-12 items-center justify-center rounded-md border border-primary/30 px-6 font-semibold text-primary hover:bg-background">
          Zobacz szczegóły
        </Link>
      </div>
    </aside>
  );
}
