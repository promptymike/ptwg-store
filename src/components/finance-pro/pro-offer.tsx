import Link from "next/link";
import "./pro-offer.css";
export function ProOffer(){return <section className="pro-offer" aria-labelledby="pro-offer-title">
  <div><h2 id="pro-offer-title">Finanse Pro: plan miesiąca i rachunki</h2><p>Połącz wydatki, rachunki i oszczędności. Zapytaj asystenta AI o zapisany budżet. Podstawowy planer nadal kupisz jednorazowo.</p></div>
  <div className="pro-offer-action"><strong>29,99 zł <small>/ miesiąc</small></strong><Link href="/finanse-pro">Zobacz Finanse Pro <span aria-hidden>↗</span></Link><span>Najpierw sprawdź bezpłatne demo.</span></div>
</section>;}
