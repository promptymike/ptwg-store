# Audyt SEO Templify.pl

Data audytu: 2026-07-29

## Architektura i źródła danych

- Framework: Next.js 16.2.12, React 19.2.4.
- Router: App Router w `src/app`, z grupami tras `(store)` i `(tools)`.
- Produkty i kategorie: publiczne rekordy Supabase z `src/lib/supabase/store.ts`; w środowisku deweloperskim dostępny jest fallback `src/data/mock-store.ts`.
- Interaktywne planery: statyczne, jawne dane w `src/data/interactive-planners.ts`, połączone z rekordami produktów po `slug` i `id`.
- Pakiety: tabela Supabase `bundles` wraz z `bundle_products`, pobierana przez `getBundlesSnapshot`.
- Blog: tabela Supabase `blog_posts`; publiczne zapytania ograniczają wyniki do `status = published`.
- Ważne strony informacyjne: rekordy Supabase oraz lokalne fallbacki stron prawnych.

## Stan przed wdrożeniem

- Istniał helper `src/lib/seo.ts` generujący title, description, canonical, Open Graph i Twitter Card, ale bez centralnej obsługi robots i ze zmiennym adresem bazowym zależnym od środowiska.
- Root layout miał title template `%s | Templify`, lecz `lang="pl"` zamiast `pl-PL`.
- Strony główne, katalog, planery, produkty, blog, kontakt, pomoc i strony prawne miały częściowe metadata. Nie wszystkie trasy prywatne i techniczne miały jawny `noindex`.
- `/produkty` używało statycznego canonical także przy filtrach. Nie było rozróżnienia pojedynczej kategorii od kombinacji filtrów.
- Istniały `sitemap.ts` i `robots.ts`. Sitemap nie zawierała statycznych kategorii ani publicznych stron pakietów, a dla produktów używała czasu generowania zamiast `updated_at`.
- Robots blokował część tras prywatnych, ale lista nie obejmowała wszystkich statusów płatności, koszyka, wishlisty, wyszukiwania, narzędzi i podglądów.
- Strona główna miała Organization, WebSite i FAQPage. Produkty miały Product, Offer, BreadcrumbList i globalne FAQPage. Planery miały Product/SoftwareApplication. Artykuły miały Article.
- JSON-LD był zabezpieczony przed znakiem `<`, ale serializacja nie neutralizowała pozostałych znaków istotnych dla osadzania w HTML.
- BreadcrumbList na produktach nie miał odpowiednika widocznego w interfejsie. Artykuły i kategorie nie miały kompletnego zestawu breadcrumbs.
- Strona produktu przy prawdziwej okładce miała H1 wyłącznie jako `sr-only`, więc nie był widoczny.
- FAQ produktu pochodziło z globalnych pytań sklepu, a nie z danych i sposobu używania konkretnego produktu.
- Kafelki kategorii prowadziły do `/produkty?kategoria=...`; brakowało indeksowalnych stron kategorii.
- Blog i produkty nie miały kompletnego linkowania produkt ↔ kategoria ↔ artykuł.
- Obrazy kart produktów są tłem CSS, a stos pakietów korzysta z natywnego `<img>`. Migracja wszystkich obrazów wymaga ostrożnej kontroli podpisanych adresów Supabase i zachowania obecnych animacji.

## Ryzyka i ograniczenia

- Nie wolno zmieniać Stripe, checkoutu, Supabase Auth, RLS ani realizacji zamówień. Wdrożenie SEO nie dotyka tych obszarów.
- Dostępność w Offer musi zależeć od rzeczywistej flagi `NEXT_PUBLIC_PURCHASES_ENABLED`.
- Oceny i opinie nie mogą trafić do schema bez widocznych, przypisanych rekordów. `aggregateRating` i `Review` pozostają wyłączone.
- Treści zdrowotne i dotyczące ADHD wymagają ręcznej kontroli merytorycznej przed publikacją. Nowe artykuły pozostaną draftami poza publicznym routingiem.
- Build może działać bez sesji użytkownika; publiczne dane do sitemap muszą korzystać z klienta publicznego/admin build-time i bez `cookies()`.

## Zakres wdrożenia

1. Ujednolicenie Metadata API, canonical, robots, sitemap i `pl-PL`.
2. Dodanie siedmiu indeksowalnych kategorii oraz widocznych breadcrumbs.
3. Dopasowanie Product/Offer/FAQ do rzeczywistych danych oraz dostępności zakupu.
4. Linkowanie wewnętrzne pomiędzy stroną główną, kategoriami, produktami i blogiem.
5. Sześć niepublikowanych draftów, testy SEO i dokumentacja powdrożeniowa.
