import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { FinanceHeroActions } from "@/components/sections/finance-hero-actions";
import { formatCurrency } from "@/lib/format";
import type { Product } from "@/types/store";

const features = [
  { title: "Wydatki", description: "Zapisuj zakupy i przypisuj je do kategorii. Zobacz, gdzie trafiają Twoje pieniądze." },
  { title: "Budżet", description: "Ustal kwotę na miesiąc. Porównaj plan z wydatkami i sprawdź, ile zostaje." },
  { title: "Oszczędności", description: "Dodaj cel i kwotę, którą chcesz odłożyć. Śledź postępy w planerze." },
];

export function InteractivePlannerHero({ product, isOwned }: {product: Product | null; isOwned: boolean}) {
  return (
    <section className="shell landing-hero" aria-labelledby="finance-hero-title">
      <div className="landing-hero-main">
        <div className="landing-product-intro">
        <div className="landing-product-title">
          <p className="landing-category">Planowanie codziennych finansów</p>
          <h1 id="finance-hero-title">Planer <br />Finansów.</h1>
        </div>
        <div className="landing-product-summary">
          <p className="landing-hero-description">Zaplanuj miesiąc i zobacz, ile pieniędzy zostaje na Twoje cele.</p>
          <p className="landing-hero-context">Budżet, codzienne wydatki i oszczędności. W przeglądarce, na telefonie i komputerze.</p>
          <div className="landing-purchase-note">
            {isOwned ? <p>Twój zakup jest w bibliotece.</p> : product ? <p><strong>{formatCurrency(product.price)}</strong><span>jednorazowo · zapis na Twoim koncie</span></p> : <p>Sprzedaż chwilowo niedostępna.</p>}
          </div>
          <FinanceHeroActions productId={product?.id ?? null} isOwned={isOwned} />
          {!isOwned ? <p className="landing-demo-note">Wypróbuj demo bez zakładania konta.</p> : null}
        </div>
      </div>
      <figure className="landing-product-stage">
        <div className="landing-preview-heading"><span>W środku planera</span><Link href={isOwned ? "/narzedzia/planer-finansow" : "/planery/planer-finansow/demo"}>{isOwned ? "Otwórz planer" : "Otwórz demo"}<ArrowUpRight size={14} aria-hidden /></Link></div>
        <Link href={isOwned ? "/narzedzia/planer-finansow" : "/planery/planer-finansow/demo"} className="landing-product-screen" aria-label={isOwned ? "Otwórz mój Planer Finansów" : "Otwórz demo Planera Finansów"}>
          <Image src="/planery-thumbs/planer-finansow.jpg" alt="Widok Planera Finansów: saldo, przychody, wydatki i podział na kategorie" width={2880} height={1800} sizes="(max-width: 899px) 100vw, 700px" loading="eager" fetchPriority="high" />
        </Link>
        <figcaption>Rzeczywisty widok planera · przykładowe dane</figcaption>
      </figure>
      </div>
      <div className="landing-feature-list" aria-label="Co zawiera Planer Finansów">
        {features.map((feature) => <div key={feature.title}><h2>{feature.title}</h2><p>{feature.description}</p></div>)}
      </div>
    </section>
  );
}
