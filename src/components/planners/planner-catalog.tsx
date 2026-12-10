import Link from "next/link";
import "@/components/sections/landing.css";
import "@/components/planners/storefront.css";
import { CatalogProductCard } from "@/components/planners/catalog-product-card";
import { interactivePlanners, type PlannerAudience } from "@/data/interactive-planners";
import { getCurrentUser } from "@/lib/session";
import { getOwnedProductIds } from "@/lib/supabase/store";

export async function PlannerCatalog({ audience }: { audience: PlannerAudience }) {
  const user = await getCurrentUser();
  const owned = await getOwnedProductIds(user?.id ?? null);
  const business = audience === "Firma i zespół";
  const planners = interactivePlanners.filter(planner => planner.audience === audience);
  return (
    <div className="landing-v2 planner-store">
      <div className="shell">
        <header className="catalog-intro">
          <h1>{business ? "Narzędzia dla biznesu" : "Planery na co dzień"}</h1>
          <p>{business ? "Grafik zespołu, wizyty w salonie i plan inwestycji. Wybierz narzędzie do pracy i sprawdź je w demo." : "Budżet, zadania, posiłki i rodzinny kalendarz. Wybierz to, co chcesz uporządkować."}</p>
        </header>
        <nav className="catalog-navigation" aria-label="Rodzaj planerów">
          <Link href="/planery" aria-current={!business ? "page" : undefined}>Planery osobiste</Link>
          <Link href="/dla-biznesu" aria-current={business ? "page" : undefined}>Dla biznesu</Link>
          <span>{planners.length} {business ? "narzędzia" : "planerów"}</span>
        </nav>
        <section id={business ? "dla-biznesu" : "dla-ciebie"} className="catalog-grid" aria-label={business ? "Narzędzia biznesowe" : "Planery osobiste"}>
          {planners.map((planner, index) => <CatalogProductCard key={planner.slug} planner={planner} eager={index < 3} isOwned={owned.has(planner.id)} />)}
        </section>
        <aside className="catalog-footnote"><p>Każdy planer możesz sprawdzić w demo przed zakupem.</p><Link href="/biblioteka">Masz już planer? Przejdź do biblioteki →</Link></aside>
      </div>
    </div>
  );
}
