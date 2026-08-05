# Repozytorium i bezpieczne wdrożenia

## Źródło prawdy

- GitHub jest źródłem prawdy dla kodu aplikacji.
- `main` odpowiada produkcji `https://templify.pl`.
- Gałęzie robocze służą wyłącznie do preview i przeglądu zmian.
- Nie promujemy deploymentu z metadanymi `gitDirty=1`. Każdy plik obecny na produkcji musi należeć do konkretnego commita.

## Pliki lokalne

Następujące materiały pozostają lokalnie i są ignorowane przez Git:

- `artifacts/` — wygenerowane filmy, audio, klatki kontrolne i grafiki reklamowe;
- `.codex-remote-attachments/` — załączniki przekazywane podczas pracy z Codexem;
- `RAPORT_EXECUTIVE_ANALITYKA_*.md` — prywatne raporty z wynikami reklam;
- `content/marketing/`, `docs/marketing/` i lokalne generatory reklam;
- `public/social/` — nieużywane przez aplikację eksporty social media.

Ignorowanie nie usuwa plików z komputera. Jeśli któryś materiał ma stać się częścią produktu, należy przenieść go do jawnie nazwanej lokalizacji, poddać przeglądowi i dodać osobnym commitem.

## Bramka przed scaleniem

Uruchom kolejno:

```bash
npm ci
npm run lint
npm run typecheck
npm run build
npm run test:commercial
```

Dla zmian SEO i analityki uruchom dodatkowo odpowiednie testy z katalogu `tests/`.

GitHub Actions korzysta tylko z publicznego adresu Supabase i klucza publishable. Klucze serwisowe Supabase, sekrety Stripe i dane klientów nie są udostępniane testom PR.

## Bezpieczeństwo użytkowników

Przed wdrożeniem zmian obejmujących sklep należy potwierdzić:

1. anonimowy użytkownik nie otwiera `/biblioteka`, `/konto` ani `/admin`;
2. aktywne produkty i ceny odpowiadają katalogowi Supabase;
3. dodanie do koszyka nie zmienia identyfikatora ani ceny produktu;
4. checkout bez sesji użytkownika pozostaje zablokowany;
5. webhook Stripe nie akceptuje żądania bez poprawnego podpisu;
6. istniejące wpisy `library_items`, zamówienia i pliki produktów nie są modyfikowane przez deployment;
7. robots, sitemap, canonical i structured data pozostają poprawne.

## Porządkowanie gałęzi

Gałąź można usunąć dopiero po potwierdzeniu, że jej commit jest osiągalny z `main`, preview nie jest potrzebne do porównania, a żaden aktywny worktree z niej nie korzysta. Nie usuwamy automatycznie lokalnych worktree ani nieopublikowanych zmian innych narzędzi.
