# Wdrożenie SEO Templify.pl

Data wdrożenia: 2026-07-29

## Zmienione obszary i pliki

- Centralne metadata i bezpieczny JSON-LD: `src/lib/seo.ts`, `src/components/seo/json-ld.tsx`.
- Mapa kategorii i treści: `src/lib/category-routes.ts`, `src/data/seo-categories.ts`.
- Breadcrumbs: `src/components/seo/breadcrumbs.tsx`.
- Metadata globalne, sitemap i robots: `src/app/layout.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts`.
- Katalog i kategorie: `src/app/(store)/produkty/page.tsx`, `src/app/(store)/kategorie/[slug]/page.tsx`, filtry i kafle kategorii.
- Produkty, planery i pakiety: strony `[slug]` w `produkty`, `planery` i `pakiety`, `src/lib/product-seo.ts`.
- Blog i strona główna: Organization, WebSite, Article, breadcrumbs i linki tematyczne.
- Źródła danych: `updatedAt` produktów, pakietów i artykułów udostępnione sitemapie.
- Drafty: sześć plików w `content/blog-drafts`.
- Kontrola: `tests/seo.spec.ts` oraz komenda `npm run test:seo`.
- Pełny stan początkowy: `SEO_AUDIT.md`.

## Utworzone publiczne URL

- `/kategorie/finanse-osobiste`
- `/kategorie/produktywnosc-i-czas`
- `/kategorie/praca-i-kariera`
- `/kategorie/zdrowie-i-dieta`
- `/kategorie/fitness-i-ruch`
- `/kategorie/macierzynstwo-i-rodzina`
- `/kategorie/mindset-i-rozwoj-osobisty`
- `/pakiety/[slug]` dla aktywnych pakietów z Supabase

## Redirecty i canonical

- Istniejący redirect hosta `www.templify.pl` → `templify.pl` pozostaje bez zmian.
- Nie dodano redirectów dla `?kategoria=`, ponieważ parametry pozostają potrzebne do zgodności filtrów i starych linków.
- Pojedynczy, rozpoznany parametr kategorii wskazuje canonical odpowiedniej strony `/kategorie/[slug]` i ma `noindex,follow`.
- Sortowanie, typ, nieznane parametry i kombinacje filtrów mają canonical `/produkty` oraz `noindex,follow`.
- Wszystkie publiczne strony mają self-referencing canonical do hosta `https://templify.pl`.

## Strony z noindex

- `/admin/*`
- `/konto/*`
- `/biblioteka`
- `/lista-zyczen`
- `/koszyk` i `/koszyk/pakiet/*`
- `/checkout` oraz statusy płatności
- `/logowanie`, `/rejestracja`, aktywacja i reset hasła
- `/szukaj` i wyniki wyszukiwania
- `/narzedzia/*` oraz dema planerów
- tokenowe strony zgłoszeń i wypisanie z newslettera
- filtrowane warianty `/produkty`
- lokalne drafty artykułów nie mają publicznej trasy, a ich frontmatter zawiera `noindex, nofollow`

Robots.txt dodatkowo ogranicza crawling tras technicznych, ale indeksacja jest wyłączana przez metadata `robots`, a nie wyłącznie przez robots.txt.

## Structured data

- Strona główna: `Organization`, `WebSite`, widoczne `FAQPage`.
- Produkty: `Product`, `Offer`, `BreadcrumbList`, produktowe `FAQPage`.
- Planery: `Product` + `SoftwareApplication`, `Offer`, `BreadcrumbList`, produktowe `FAQPage`.
- Pakiety: `Product`, `Offer`, `hasPart`, `BreadcrumbList`.
- Kategorie: `BreadcrumbList`, `ItemList`, widoczne `FAQPage`.
- Artykuły: `Article`, `BreadcrumbList`.

`Offer` używa rzeczywistej ceny PLN i flagi `NEXT_PUBLIC_PURCHASES_ENABLED`. Gdy zakupy są wyłączone, UI oraz schema pokazują brak dostępności. Nie dodano `aggregateRating` ani `Review`.

## Elementy wymagające ręcznej kontroli

1. Sprawdzić w CMS unikalność i jakość istniejących `seo_title` oraz `seo_description`; wartości CMS mają pierwszeństwo nad opisem domyślnym.
2. Zweryfikować merytorycznie wszystkie treści dotyczące zdrowia, ciąży, ćwiczeń i ADHD przed publikacją.
3. Przypisać rzeczywistego autora, okładkę i powiązane produkty do każdego zaakceptowanego draftu.
4. Sprawdzić, czy każdy produkt ma kompletną listę `includes`, format, liczbę stron, opis i aktualną cenę.
5. Potwierdzić dane operatora i adres kontaktowy w ustawieniach Supabase.
6. Kontynuować migrację teł CSS oraz stosu okładek pakietów do `next/image` dopiero po wizualnym sprawdzeniu podpisanych URL Supabase i animacji. Obecne zmiany nie naruszają designu.
7. Jeżeli w danej kategorii nie istnieje opublikowany, tematycznie dopasowany artykuł, sekcja poradników jest ukryta zamiast tworzyć fałszywy link.

## Weryfikacja po wdrożeniu

Lokalnie:

```bash
npm run lint
npm run typecheck
npm run build
npm run test:seo
```

Test sprawdza status 200 sitemap i robots, prywatne URL w sitemapie, unikalność metadata głównych szablonów, jeden H1, canonical, parsowanie JSON-LD oraz zgodność ceny i availability z UI.

## Google Search Console

1. Zweryfikuj usługę domenową `templify.pl` przez rekord DNS.
2. W sekcji „Mapy witryn” prześlij `https://templify.pl/sitemap.xml`.
3. Użyj „Sprawdzenie adresu URL” dla strony głównej, `/produkty`, `/planery`, każdej nowej kategorii i kilku produktów.
4. Sprawdź „Przetestuj opublikowany URL”, aby potwierdzić canonical, możliwość indeksacji i wyrenderowany H1.
5. W raporcie indeksowania obserwuj „Strona alternatywna z prawidłowym tagiem strony kanonicznej” dla starych adresów filtrowanych oraz upewnij się, że trasy prywatne są wykluczone przez `noindex`.
6. Po zebraniu danych przejrzyj raporty „Podstawowe wskaźniki internetowe” i „Ulepszenia” dla danych uporządkowanych produktów.
7. Po publikacji każdego ręcznie zaakceptowanego artykułu sprawdź jego Article i BreadcrumbList w teście wyników z elementami rozszerzonymi, a następnie poproś o indeksację.
