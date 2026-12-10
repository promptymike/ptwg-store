import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { InteractivePlanner } from "@/data/interactive-planners";
import { formatCurrency } from "@/lib/format";

export function CatalogProductCard({ planner, isOwned = false, eager = false }: { planner: InteractivePlanner; isOwned?: boolean; eager?: boolean }) {
  return (
    <article className="catalog-product">
      <Link className="catalog-product-image" href={`/planery/${planner.slug}`} aria-label={`Zobacz ${planner.name}`}>
        {planner.thumbnail ? <Image src={planner.thumbnail} alt={`Widok ${planner.name}`} width={2880} height={1800} sizes="(max-width: 599px) 100vw, (max-width: 1000px) 50vw, 400px" loading={eager ? "eager" : "lazy"} /> : <span>{planner.name}</span>}
      </Link>
      <div className="catalog-product-meta"><span>{planner.category}</span>{isOwned ? <span>W Twojej bibliotece</span> : <span>Zakup jednorazowy</span>}</div>
      <div className="catalog-product-heading"><h2><Link href={`/planery/${planner.slug}`}>{planner.name}</Link></h2><span>{formatCurrency(planner.price)}</span></div>
      <p className="catalog-product-description">{planner.tagline}</p>
      <div className="catalog-product-actions">
        <Link href={`/planery/${planner.slug}`} className="catalog-details">Zobacz szczegóły<ArrowUpRight size={15} aria-hidden /></Link>
        {isOwned ? <Button render={<Link href={`/narzedzia/${planner.slug}`} />}>Otwórz planer</Button> : <Button variant="outline" render={<Link href={`/planery/${planner.slug}/demo`} />}>Sprawdź demo</Button>}
      </div>
    </article>
  );
}
