import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, ChartNoAxesCombined, KeyRound, CreditCard, LockKeyhole } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FinanceDemoLink, ForecastSample } from "./forecast-sample";
import { getPublishedBlogPostCount } from "@/lib/supabase/blog";
import { SalesPurchase } from "@/components/sales-preview/sales-preview-client";
import { getStoreProductBySlug, getOwnedProductIds, getCustomerLibrarySnapshot } from "@/lib/supabase/store";
import { getCurrentUser, getCurrentProfile } from "@/lib/session";
import { formatCurrency } from "@/lib/format";
import "./sales-preview.css";
import "./finance-home.css";
import { JsonLd } from "@/components/seo/json-ld";
import { getCanonicalUrl } from "@/lib/seo";
import { getInteractivePlanner } from "@/data/interactive-planners";
import { AffiliateCapture } from "@/components/analytics/affiliate-capture";
import { CampaignAttributionCapture } from "@/components/analytics/campaign-attribution-capture";
import { WishlistSync } from "@/components/products/wishlist-sync";
import { TesterFeedbackWidget } from "@/components/testing/tester-feedback-widget";


const comparison = [
  ["Wykresy i plan miesiąca", "Ustawiasz formuły", "Plan i raporty", "Wykresy i prognoza od razu"],
  ["Na telefonie", "Edycja komórek", "iOS i Android", "W przeglądarce"],
  ["Koszt po roku", "0 zł przy posiadanej licencji", "200–400 zł / rok¹", "69 zł jednorazowo"],
  ["Połączenie z bankiem", "Bez logowania", "Synchronizacja często wymaga dostępu do historii konta", "Bez podawania haseł"],
  ["Eksport danych", "Plik arkusza lub CSV", "Eksport według planu", "Transakcje do CSV"],
];

export async function SalesHome({ preview = false }: { preview?: boolean }) {
  const [product, user, blogPostCount] = await Promise.all([
    getStoreProductBySlug("planer-finansow"), getCurrentUser(), getPublishedBlogPostCount(),
  ]);
  const [owned, library, profile] = await Promise.all([
    getOwnedProductIds(user?.id ?? null),
    user ? getCustomerLibrarySnapshot(user.id) : null,
    user ? getCurrentProfile() : null,
  ]);
  const isOwned = Boolean((product && owned.has(product.id)) || library?.items.some(item => item.slug === "planer-finansow"));
  const faqs = [
    { question: "Czy poradzę sobie bez znajomości finansów?", answer: "Zaczynasz od wpisania przychodu i wydatku. Planer podsumuje kwoty, a limity i cele możesz dodawać stopniowo. Sprawdź demo, żeby przekonać się, czy ten sposób pracy Ci odpowiada." },
    { question: "Gdzie znajdę planer po zakupie?", answer: "Po potwierdzeniu płatności planer pojawi się w Twojej bibliotece. Zaloguj się na konto użyte przy zakupie i wybierz Otwórz planer. Pełna wersja zapisuje Twoje dane na koncie." },
    { question: "Czy muszę połączyć planer z bankiem?", answer: "Kwoty wpisujesz samodzielnie. Planer nie prosi o login ani hasło do banku." },
    { question: "Czy po roku pojawi się opłata?", answer: "Kupujesz planer jednorazowo. Dostęp do kupionego planera nie ma opłaty za odnowienie." },
    { question: "Czy mogę pobrać swoje dane?", answer: "Tak. W widoku transakcji możesz wyeksportować przychody i wydatki do pliku CSV." },
    { question: "Czy mogę zmieniać urządzenia?", answer: "Tak. Otwórz bibliotekę na tym samym koncie w przeglądarce telefonu lub komputera, aby wrócić do zapisanego budżetu." },
  ];
  const cartProduct = product ? {
    id: product.id, slug: product.slug, name: product.name,
    category: product.category, shortDescription: product.shortDescription,
    price: product.price, coverGradient: product.coverGradient,
  } : null;

  return <div className="storefront sales-preview">
    <a className="storefront-skip" href="#main-content">Przejdź do treści</a>
    {!preview ? <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Organization", name: "Templify", url: getCanonicalUrl("/"), logo: getCanonicalUrl("/brand/templify-main.webp"), contactPoint: [{ "@type": "ContactPoint", contactType: "customer support", email: "kontakt@templify.pl", availableLanguage: ["Polish"] }] }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", name: "Templify", url: getCanonicalUrl("/"), inLanguage: "pl-PL", potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${getCanonicalUrl("/szukaj")}?q={search_term_string}` }, "query-input": "required name=search_term_string" } }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(faq => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })) }} />
      <AffiliateCapture /><CampaignAttributionCapture />
      {user ? <WishlistSync /> : null}
      {profile?.is_tester ? <TesterFeedbackWidget /> : null}
    </> : null}
    <SiteHeader hasBlogPosts={blogPostCount > 0} profile={user ? {
      initials: (profile?.full_name || user.email || "K").slice(0, 2).toUpperCase(),
      displayName: profile?.full_name || "Moje konto",
      email: user.email || "",
      isAdmin: profile?.role === "admin",
      isTester: Boolean(profile?.is_tester),
    } : null} />

    <main id="main-content" tabIndex={-1}>
      {user ? <section className="sales-member sales-shell" aria-label="Twoje produkty">
        <div><strong>Wróć do swoich planerów</strong><nav aria-label="Twoje konto"><Link href="/biblioteka">Moja biblioteka</Link><Link href="/konto">Ustawienia konta</Link>{profile?.role === "admin" ? <Link href="/admin">Panel administracyjny</Link> : null}</nav></div>
        {library?.items.length ? <div className="sales-member-products">{library.items.slice(0, 4).map(item => {
          const planner = getInteractivePlanner(item.slug);
          return <Link key={item.id} href={planner ? `/narzedzia/${item.slug}` : `/api/library/${item.productId}/read`} target={planner ? undefined : "_blank"} rel={planner ? undefined : "noopener noreferrer"}>{item.name}<ArrowUpRight size={15} /></Link>;
        })}</div> : null}
      </section> : null}
      <section className="sales-shell finance-hero" aria-labelledby="sales-title">
        <div className="finance-intro">
          <p className="finance-product-name"><ChartNoAxesCombined size={18} aria-hidden /> Planer Finansów</p>
          <h1 id="sales-title">Ile wydasz do końca miesiąca?</h1>
          <p className="finance-lead">Wpisz zakupy, sprawdź prognozę i zobacz, ile zostało w budżecie na jedzenie.</p>
          <div className="finance-price">{product ? <><strong>{formatCurrency(product.price)}</strong><span>jednorazowo, bez abonamentu</span></> : <span>Cena chwilowo niedostępna</span>}</div>
          <div className="finance-actions">
            <SalesPurchase product={cartProduct} isOwned={isOwned} preview={preview} />
            <FinanceDemoLink preview={preview} />
          </div>
          <ul className="finance-trust"><li className="trust-payments"><CreditCard />BLIK · Karta · Apple Pay</li><li><KeyRound />Dostęp po płatności</li><li><LockKeyhole />Bez logowania do banku</li></ul>
        </div>
        <ForecastSample preview={preview} initialDay={new Date().toISOString().slice(0, 10)} />
      </section>

      <section className="inside-section sales-shell" aria-labelledby="inside-title">
        <h2 id="inside-title">Co jest w środku?</h2>
        <div className="inside-grid">
          <figure className="inside-device">
            <figcaption><h3>Budżet pod ręką</h3><p>Zapisz wydatek w telefonie i wróć do tego samego miesiąca na komputerze.</p></figcaption>
            <div className="inside-art"><Image src="/previews/finance-sales/workspace-light.webp" alt="Przegląd budżetu na komputerze" width={1400} height={1008} sizes="(max-width:760px) 78vw, 40vw" /><Image src="/previews/finance-sales/workspace-phone.webp" alt="Ten sam planer na telefonie" width={600} height={1154} sizes="140px" /></div>
          </figure>
          <figure className="inside-charts">
            <figcaption><h3>Na co idą pieniądze?</h3><p>Porównaj przychody z wydatkami i sprawdź udział każdej kategorii.</p></figcaption>
            <div className="inside-art"><Image src="/previews/finance-sales/workspace-charts.webp" alt="Wykres przychodów i wydatków oraz wydatki według kategorii" width={1100} height={475} sizes="(max-width:760px) 90vw, 36vw" /></div>
          </figure>
          <figure className="inside-goals">
            <figcaption><h3>Oszczędności z celem</h3><p>Zobacz, ile już masz na wakacje i ile jeszcze brakuje do celu.</p></figcaption>
            <div className="inside-art"><Image src="/previews/finance-sales/goals.webp" alt="Cele finansowe w planerze. Poduszka finansowa i wakacje z osobnymi paskami postępu." width={1830} height={1020} sizes="(max-width:760px) 90vw, 38vw" /></div>
          </figure>
          <figure className="inside-night">
            <figcaption><h3>Wieczorny przegląd</h3><p>Przełącz planer na ciemny motyw, gdy podsumowujesz dzień.</p></figcaption>
            <div className="inside-art"><Image src="/previews/finance-sales/workspace-night.webp" alt="Przegląd finansów w trybie ciemnym" width={1200} height={864} sizes="(max-width:760px) 85vw, 42vw" /></div>
          </figure>
        </div>
      </section>
      <section className="choice sales-shell" aria-labelledby="choice-title">
        <h2 id="choice-title">Dlaczego 69 zł raz?</h2>
        <table className="comparison-desktop">
          <thead><tr><th scope="col">Co porównujesz</th><th scope="col">Własny Excel</th><th scope="col">Aplikacje w abonamencie</th><th scope="col">Planer Finansów</th></tr></thead>
          <tbody>{comparison.map(([label, sheet, app, planner]) => <tr key={label}>
            <th scope="row">{label}</th><td>{sheet}</td><td>{app}</td><td>{planner}</td>
          </tr>)}</tbody>
        </table>
        <div className="comparison-mobile">
          <table><thead><tr><th scope="col">Aplikacje w abonamencie</th><th scope="col">Planer Finansów</th></tr></thead>
            {comparison.map(([label, , app, planner]) => <tbody key={label}>
              <tr><th scope="rowgroup" colSpan={2}>{label}</th></tr>
              <tr><td>{app}</td><td>{planner}</td></tr>
            </tbody>)}
          </table>
        </div>
        <p className="choice-source">¹ Przykładowy koszt 12 miesięcy przy abonamencie od 16,67 do 33,33 zł miesięcznie, w zaokrągleniu.</p>
      </section>
      <section className="start sales-shell" aria-labelledby="start-title"><h2 id="start-title">Jak zaczynasz po zakupie?</h2><ol>
        <li><strong>Płacisz raz 69 zł.</strong><span>Logujesz się lub zakładasz konto przed płatnością.</span></li>
        <li><strong>Otwierasz bibliotekę.</strong><span>Planer działa w przeglądarce, bez instalacji.</span></li>
        <li><strong>Wpisujesz swoje kwoty.</strong><span>Budżet zapisuje się na Twoim koncie.</span></li>
      </ol></section>
      <section className="sales-shell sales-before-buy" aria-labelledby="sales-questions-title">
        <div><h2 id="sales-questions-title">Pytania przed zakupem</h2><p>Masz inne pytanie o planer?</p><Link href="/pomoc">Napisz do nas <ArrowRight size={17} aria-hidden /></Link></div>
        <div className="sales-faq">{faqs.map(faq => <details name="sales-faq" key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div>
      </section>

      <section className="closing sales-shell"><div><h2>Sprawdź swój miesiąc bez abonamentu.</h2><p>69 zł jednorazowo · Dostęp na Twoim koncie po płatności</p><div className="closing-actions"><SalesPurchase product={cartProduct} isOwned={isOwned} preview={preview} closing /><FinanceDemoLink preview={preview} /></div></div></section>
    </main>
    <SiteFooter />
    {preview ? <div className="sales-review-note sales-shell">Podgląd projektu</div> : null}
  </div>;
}
