# Audyt gotowości komercyjnej Templify

Data audytu: 27 lipca 2026  
Zakres: storefront, konto użytkownika, koszyk i checkout, Supabase, Stripe,
Vercel, prywatność/cookies, bezpieczeństwo, responsywność, testy E2E i capacity.

## Werdykt

Kod i infrastruktura przeszły lokalną bramkę jakości. Wdrożenie produkcyjne oraz
pomiar capacity są ostatnim etapem audytu i zostaną wpisane do tego dokumentu po
promocji przetestowanego deploymentu preview.

Nie wykonano prawdziwego obciążenia karty ani płatnego zamówienia. Taki test
tworzy realną transakcję i powinien zostać wykonany kontrolowanym zakupem
end-to-end po akceptacji kosztu i użyciu wskazanego konta testowego.

## Najważniejsze naprawy

### Wiarygodność sklepu

- Usunięto z publicznego storefrontu opinie, gwiazdki, liczniki sprzedaży i
  ręcznie ustawiane oznaczenia „bestseller”.
- Wyzerowano te komunikaty także w produkcyjnej bazie.
- Sekcja „Najczęściej kupowane” pojawi się dopiero wtedy, gdy istnieją faktycznie
  opłacone/zrealizowane pozycje zamówień. Ranking jest wyliczany z transakcji,
  a nie ustawiany ręcznie.
- Produkcja nie podstawia już przykładowych produktów, pakietów ani opinii, gdy
  Supabase zwróci błąd lub pusty wynik.
- Karty produktów używają nazw, opisów, cen i identyfikatorów z bazy, bez
  nadpisywania ich marketingowymi mockami.

### Dane i Supabase

- Polityki publicznego katalogu RLS nie wywołują już funkcji administracyjnej.
- Publiczny odczyt jest ograniczony do aktywnych/opublikowanych rekordów.
- Tabela opinii nie jest publicznie odczytywalna i nie ma opublikowanych wpisów.
- Dodano atomowy, współdzielony limiter żądań dla wszystkich instancji
  serverless oraz indeks obsługujący zgłoszenia użytkownika.
- Newsletter przechowuje czas i wersję udzielonej zgody.
- Historia migracji lokalnej i zdalnej jest zgodna do migracji
  `20260727075604_commercial_readiness_hardening`.

### Konto, cookies i prywatność

- Rejestracja przez e-mail i Google wymaga jawnej, domyślnie odznaczonej
  akceptacji regulaminu i polityki prywatności.
- Newsletter wymaga osobnej, domyślnie odznaczonej zgody.
- Baner cookies nie sugeruje nieużywanej kategorii marketingowej.
- Analityka, atrybucja i parametr afiliacyjny uruchamiają się dopiero po zgodzie
  analitycznej.
- Dodano widoczne ustawienia cookies w stopce.
- Politykę cookies powiązano z faktycznym zachowaniem aplikacji.
- Reporter błędów nie utrwala identyfikatora użytkownika w `localStorage` i nie
  wysyła user-agenta w payloadzie aplikacyjnym.

### Checkout, Stripe i warstwa prawna

- Publiczny healthcheck checkoutu nie ujawnia nazw sekretów, trybu kluczy,
  stanu katalogu ani szczegółów konta. Szczegóły widzi tylko administrator lub
  środowisko developerskie.
- Sklep pokazuje neutralny komunikat o dodatkowych opłatach zamiast
  niepotwierdzonego twierdzenia o VAT.
- Checkout jest gotowy tylko wtedy, gdy jednocześnie działają: flaga sprzedaży,
  dane sprzedawcy, mapowania produktów, webhook, przypięte konto Stripe oraz
  gotowość konta.
- Zweryfikowano gotowość konta Stripe, webhook oraz zgodność 27 mapowań
  katalogowych. Nie włączono Stripe Tax bez potwierdzonej rejestracji
  podatkowej.

### Vercel i bezpieczeństwo

- Funkcje ustawiono w regionie `arn1`, bliżej bazy Supabase w Sztokholmie.
- Dodano przekierowanie `www` do domeny kanonicznej.
- Dodano globalne nagłówki bezpieczeństwa i restrykcyjny CSP dla osadzanego
  planera.
- Wygasłe/nieistniejące tokeny odświeżania Supabase są bezpiecznie czyszczone
  zamiast generować błąd 500.
- Cron proszący o opinie został usunięty z harmonogramu.

## Nowa bramka jakości przed wdrożeniem

Polecenia:

```text
npm run lint
npm run typecheck
npm run build
npm run test:commercial
npm run test:legacy
```

Nowy pakiet `tests/commercial-readiness.spec.ts` wykonuje 16 scenariuszy na
desktopie 1440 px i mobile 390 px:

1. anonimowy kontrakt katalogu i blokada tabel niepublicznych,
2. brak nieudowodnionych rankingów, opinii i ocen,
3. spójność UUID i ceny: Supabase → karta produktu → koszyk,
4. integralność pakietów,
5. świadome zgody newslettera i rejestracji,
6. zachowanie banera i ustawień cookies,
7. minimalny healthcheck oraz ochrona API/webhooka,
8. nagłówki bezpieczeństwa, semantyka nagłówków, responsywność i redirect auth.

Wynik lokalny:

- ESLint: PASS
- TypeScript: PASS
- produkcyjny build Next.js z włączoną sprzedażą: PASS
- nowy pakiet: 16/16 PASS
- pakiet regresji: 25 PASS, 1 SKIP, 0 FAIL

Pominięty test jest świadomie warunkowym scenariuszem wymagającym danych, których
nie ma w pustym stanie sklepu.

## Test capacity

Skrypt `tests/load/commercial-capacity.mjs` wykonuje bezpieczny dla danych,
wyłącznie odczytowy ramp test. Domyślne poziomy współbieżności to
10, 25, 50, 100, 160 i 240, po 10 sekund na poziom. Test zatrzymuje rampę, gdy:

- błędy osiągną 5% albo
- p95 przekroczy 10 sekund.

Wynik produkcyjny: **oczekuje na deployment**.

## Pozostałe ryzyka wymagające decyzji właściciela

1. W Supabase należy włączyć ochronę przed przejętymi/wyciekłymi hasłami.
2. CAPTCHA dla rejestracji i logowania wymaga wyboru dostawcy i dodania kluczy.
3. Status rejestracji VAT/OSS i ostateczną treść dokumentów powinien potwierdzić
   polski doradca podatkowy/prawnik. Kod nie składa już niepotwierdzonych
   deklaracji.
4. Pełny test płatności wymaga kontrolowanego realnego zakupu, sprawdzenia
   webhooka, maila, wpisu zamówienia, biblioteki i refundu.
5. Przed większą kampanią należy powtórzyć capacity test i ustawić alerty dla
   p95, błędów funkcji, błędów webhooka oraz opóźnień bazy.

## Procedura kolejnych wdrożeń

1. Uruchomić pełną bramkę jakości lokalnie/CI.
2. Wdrożyć preview.
3. Uruchomić `test:commercial` przeciwko URL preview.
4. Promować dokładnie ten sam deployment na produkcję.
5. Uruchomić `test:commercial` przeciwko `https://templify.pl`.
6. Sprawdzić healthcheck, logi Vercel, webhook Stripe i alerty Supabase.
7. Wykonać capacity test przed kampanią o istotnie większym ruchu.
