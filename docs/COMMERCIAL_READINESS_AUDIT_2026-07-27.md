# Audyt gotowości komercyjnej Templify

Data audytu: 27 lipca 2026  
Zakres: storefront, konto użytkownika, koszyk i checkout, Supabase, Stripe,
Vercel, prywatność/cookies, bezpieczeństwo, responsywność, testy E2E i capacity.

## Werdykt

**Status techniczny: warunkowe GO do soft launchu.** Finalna wersja została
zbudowana na chronionym preview i wdrożona na produkcję jako deployment
`dpl_8EF3gz2N4EFBXm4aSRUVkgcUzrEi`. Domena `https://templify.pl` zwraca
`ready: true`; produkcyjny pakiet anonimowy przeszedł 16/16, a nowy pakiet
autoryzowany 4/4 na desktopie i mobile.

Przed płatną kampanią pozostają dwie decyzje biznesowe: kontrolowany prawdziwy
zakup end-to-end oraz potwierdzenie podatkowo-prawne sprzedawcy. Nie są to
ukryte błędy aplikacji, ale elementy, których nie da się wiarygodnie zatwierdzić
samym testem technicznym.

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
- Widget „Zgłoś błąd” jest renderowany wyłącznie użytkownikom z
  `is_tester = true`.
- Endpoint zgłoszeń weryfikuje rolę testera również po stronie serwera:
  zwykły klient otrzymuje 403, więc ukrycie przycisku nie jest jedyną ochroną.

### Konta klienta, administratora i testera

- Dodano `tests/commercial-authenticated.spec.ts`, który tworzy dwa tymczasowe,
  potwierdzone konta Supabase na każdy profil Playwright.
- Konto klienta sprawdza: logowanie, profil, pustą bibliotekę, odmowę dostępu do
  admina, koszyk, checkout, prefill e-maila, wymaganą zgodę dostawy cyfrowej,
  ochronę API oraz wylogowanie.
- Konto administratora jest tworzone przez rzeczywisty mechanizm
  `admin_allowlist`, a nie przez obejście triggera chroniącego pole `role`.
- To samo konto ma chwilowo `is_tester = true`; test sprawdza panel admina,
  widget testera, zapis kontrolnego zgłoszenia i jego stan w bazie.
- Test nie klika finalnego przycisku Stripe i nie obciąża karty.
- `afterAll` usuwa konta Auth, profile, kontrolne zgłoszenie i tymczasowy wpis
  allowlisty. Kontrola po testach wykazała 0 kont `codex-audit+` i 0 wpisów
  allowlisty.

### Usunięcie fikcyjnego social proof

- Usunięto z aplikacji moduł wystawiania i moderacji recenzji, endpoint
  przypomnień, szablon e-maila, stronę `/admin/recenzje` i zarządzanie
  testimonials w CMS.
- Usunięto linki, karty dashboardu, onboarding i szybkie akcje dotyczące
  recenzji.
- Usunięto ręczny wybór badge’a i checkboxa „bestseller” z edytora oraz importu
  Product Master. Historyczne kolumny bazy pozostają dla zgodności migracji,
  ale nie są eksponowane użytkownikom.
- Ranking sprzedażowy nadal może powstać wyłącznie z pozycji rzeczywiście
  zrealizowanych zamówień.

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
- Publiczny katalog, pakiety, snapshot homepage i licznik bloga są cache’owane
  przez Next.js przez 60 sekund, a odczyty korzystają z klienta publicznego RLS
  bez dostępu do cookies.
- Anonimowe wizyty nie wykonują zbędnego, weryfikowanego zapytania do Supabase
  Auth, jeśli przeglądarka nie ma cookie sesji.

## Nowa bramka jakości przed wdrożeniem

Polecenia:

```text
npm run lint
npm run typecheck
npm run build
npm run test:commercial
npm run test:commercial:auth
npm run test:legacy
```

Test autoryzowany jest domyślnie opt-in, ponieważ wykonuje kontrolowane mutacje
w Supabase. Uruchomienie:

```text
E2E_CREATE_EPHEMERAL_USER=true npm run test:commercial:auth
```

W PowerShell należy ustawić zmienną przez
`$env:E2E_CREATE_EPHEMERAL_USER='true'` przed poleceniem. Test wymaga
`SUPABASE_SECRET_KEY` lub `SUPABASE_SERVICE_ROLE_KEY` i nigdy nie wypisuje
sekretu ani hasła konta.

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
- nowy pakiet autoryzowany: 4/4 PASS lokalnie i 4/4 PASS na produkcji
- pakiet regresji: 23 PASS, 3 warunkowe SKIP, 0 FAIL przy lokalnie wyłączonych
  zakupach
- chronione preview: 16/16 PASS
- produkcja `https://templify.pl`: 16/16 PASS
- produkcja po testach: 0 odpowiedzi 5xx w logach Vercel
- Supabase po testach: 0 tymczasowych kont i 0 tymczasowych wpisów allowlisty
- manualny smoke test: homepage, produkt, koszyk, rejestracja i cookies PASS

Pominięty test jest świadomie warunkowym scenariuszem wymagającym danych, których
nie ma w pustym stanie sklepu.

## Test capacity

Skrypt `tests/load/commercial-capacity.mjs` wykonuje bezpieczny dla danych,
wyłącznie odczytowy ramp test. Domyślne poziomy współbieżności to
10, 25, 50, 100, 160 i 240, po 10 sekund na poziom. Test zatrzymuje rampę, gdy:

- błędy osiągną 5% albo
- p95 przekroczy 10 sekund.

Finalny standardowy ramp test po naprawach:

| Równoległe wejścia | Żądania/s | Błędy | p95 |
|---:|---:|---:|---:|
| 10 | 45,3 | 0% | 390 ms |
| 25 | 128,0 | 0% | 320 ms |
| 50 | 189,8 | 0% | 494 ms |
| 100 | 308,1 | 0% | 1 043 ms |
| 160 | 701,2 | 0% | 372 ms |
| 240 | 990,0 | 0% | 379 ms |

Rozszerzony, krótki test przeciążeniowy:

| Równoległe wejścia | Żądania/s | Błędy | p95 |
|---:|---:|---:|---:|
| 320 | 79,8 | 0% | 8 006 ms |
| 480 | 703,2 | 0% | 4 129 ms |
| 640 | 128,8 | 16,61% | 11 510 ms |

**Wniosek:** 240 równoległych pełnych renderów homepage jest potwierdzonym
bezpiecznym maksimum tego testu. Degradacja zaczyna się powyżej 240, a testowy
próg załamania wystąpił przy 640 klientach. Wynik 640 przekroczył obie bramki
stopu. Brak klastrów wyjątków w logach Vercel po finalnym teście wskazuje na
nasycenie przepustowości/połączeń, a nie błąd aplikacyjny.

Przed cache’owaniem katalogu próba przy 240 klientach powodowała timeouty
Supabase 522 i p95 25 951 ms. Po naprawie poziom 240 osiągnął p95 379 ms bez
błędów. Test mierzy odczyt homepage, nie wydajność zapisu zamówień ani webhooków.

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
6. Uruchomić opt-in `test:commercial:auth` przeciwko produkcji lub
   niechronionemu preview i potwierdzić automatyczne sprzątnięcie danych.
7. Sprawdzić healthcheck, logi Vercel, webhook Stripe i alerty Supabase.
8. Wykonać capacity test przed kampanią o istotnie większym ruchu.
