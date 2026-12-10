import {
  LegalCallout,
  LegalSection,
  LegalShell,
  LegalToc,
} from "@/components/legal/legal-document";
import { CookieSettingsButton } from "@/components/compliance/cookie-settings-button";

const toc = [
  { href: "#s1", num: "§1", label: "Zakres dokumentu" },
  { href: "#s2", num: "§2", label: "Technologie niezbędne" },
  { href: "#s3", num: "§3", label: "Analityka i marketing" },
  { href: "#s4", num: "§4", label: "Zarządzanie zgodą" },
  { href: "#s5", num: "§5", label: "Okresy przechowywania" },
];

export function PolitykaCookiesContent() {
  return (
    <LegalShell
      eyebrow="Dokument prawny"
      title="Polityka cookies"
      lead="Wyjaśniamy, jakie pliki cookies i podobne technologie wykorzystuje templify.pl oraz jak możesz zarządzać zgodą."
      effectiveDate="1 sierpnia 2026 r."
    >
      <LegalToc items={toc} />

      <LegalSection id="s1" num="§1" title="Zakres dokumentu">
        <p>
          Serwis korzysta z plików cookies oraz pamięci przeglądarki, takiej jak{" "}
          <code>localStorage</code>, aby utrzymać sesję, koszyk, preferencje i —
          wyłącznie po zgodzie — mierzyć korzystanie ze strony.
        </p>
        <p>
          Narzędzia analityczne i marketingowe uruchamiamy wyłącznie po
          odpowiedniej, dobrowolnej zgodzie Użytkownika.
        </p>
      </LegalSection>

      <LegalSection id="s2" num="§2" title="Technologie niezbędne">
        <ul>
          <li>
            <strong>Sesja i uwierzytelnianie:</strong> cookies Supabase potrzebne
            do logowania, odświeżania sesji oraz ochrony konta i biblioteki.
          </li>
          <li>
            <strong>Zapamiętanie wyboru zgody:</strong> cookie{" "}
            <code>templify_cookie_consent</code> i odpowiadający wpis w pamięci
            przeglądarki.
          </li>
          <li>
            <strong>Funkcje sklepu:</strong> lokalne dane koszyka, listy życzeń,
            motywu oraz roboczych ustawień interfejsu.
          </li>
          <li>
            <strong>Bezpieczeństwo i diagnostyka:</strong> krótkotrwałe dane
            techniczne i logi potrzebne do zapobiegania nadużyciom oraz usuwania
            awarii.
          </li>
        </ul>
        <LegalCallout>
          <p>
            Technologie niezbędne nie służą reklamie i nie można ich wyłączyć z
            poziomu banera, ponieważ bez nich podstawowe funkcje serwisu mogą nie
            działać.
          </p>
        </LegalCallout>
      </LegalSection>

      <LegalSection id="s3" num="§3" title="Analityka i marketing po zgodzie">
        <p>
          Po zaznaczeniu kategorii analitycznej możemy uruchomić Google
          Analytics 4 (identyfikator G-3GNFD1GNFZ), Plausible Analytics,
          Vercel Web Analytics, PostHog Product Analytics i PostHog Session
          Replay oraz własne pomiary zdarzeń sklepu. Służą one do oceny
          działania stron, źródeł ruchu i ścieżki zakupowej.
        </p>
        <p>
          Zakres może obejmować odwiedzoną stronę, przybliżone dane techniczne,
          źródło wejścia, identyfikator losowy, identyfikator Konta po
          zalogowaniu oraz zdarzenia takie jak kliknięcie, logowanie, dodanie
          produktu do koszyka i zakup. PostHog może również tworzyć nagranie
          przebiegu sesji. Pola formularzy są maskowane, a treści hasła, tokeny
          uwierzytelniające i dane karty płatniczej są wyłączone z pomiaru.
        </p>
        <p>
          Kod bazowy Meta Pixel (identyfikator 1944238486270939), dostarczany
          przez Meta Platforms, ładuje się po zaakceptowaniu kategorii
          marketingowej. Pixel rejestruje wtedy wyświetlenia stron, aby mierzyć skuteczność reklam i
          wspierać kierowanie kampanii. Meta może wtedy zapisywać własne
          identyfikatory, takie jak <code>_fbp</code> i <code>_fbc</code>.
        </p>
        <p>
          Po zgodzie analitycznej zapisujemy parametry UTM, a po zgodzie marketingowej
          identyfikator kliknięcia reklamy Meta (<code>fbclid</code>), jeśli występuje.
          Przechowujemy je w <code>sessionStorage</code> i jako kopię w <code>localStorage</code>
          przez maksymalnie 7 dni. Przy zakupie dołączamy dostępne parametry do sesji
          płatności Stripe i do zamówienia, aby mierzyć skuteczność kampanii.
        </p>
        <p>
          Tag Google Ads (identyfikator AW-18362562520) korzysta z
          zaawansowanego Consent Mode v2. Przed udzieleniem zgody wszystkie
          sygnały analityczne i reklamowe mają stan odmowy: tag nie zapisuje
          reklamowych cookies ani nie personalizuje reklam, ale może przesłać
          do Google pozbawiony identyfikatorów sygnał techniczny. Pełny pomiar
          kampanii i przypisywanie zakupów uruchamiamy dopiero po zaakceptowaniu
          odpowiedniej kategorii.
        </p>
      </LegalSection>

      <LegalSection id="s4" num="§4" title="Zarządzanie zgodą">
        <p>
          Zgody analityczną i marketingową można zaakceptować albo odrzucić
          niezależnie, bez utraty dostępu do sklepu. Wycofanie zgody działa na
          przyszłość i usuwa lokalne identyfikatory analityczne zapisane przez
          Templify i PostHog oraz dostępne cookies Google Analytics i Meta Pixel.
        </p>
        <CookieSettingsButton />
        <p>
          Cookies możesz też usuwać w ustawieniach przeglądarki. Zablokowanie
          wszystkich cookies może uniemożliwić logowanie, zakup lub korzystanie
          z biblioteki.
        </p>
      </LegalSection>

      <LegalSection id="s5" num="§5" title="Okresy przechowywania">
        <ul>
          <li>wybór zgody: maksymalnie 180 dni,</li>
          <li>cookies sesyjne: do wylogowania lub wygaśnięcia sesji,</li>
          <li>
            dane lokalne koszyka i preferencji: do ich usunięcia przez
            Użytkownika albo przeglądarkę,
          </li>
          <li>
            dane analityczne: zgodnie z okresami retencji wskazanymi w Polityce
            prywatności i ustawieniach dostawców.
          </li>
          <li>
            cookies Google Analytics, takie jak <code>_ga</code> i{" "}
            <code>_ga_*</code>: zgodnie z ustawieniami retencji usługi Google
            Analytics 4,
          </li>
          <li>
            nagrania sesji PostHog: 30 dni; pozostałe zdarzenia analityczne:
            zgodnie z retencją projektu PostHog,
          </li>
          <li>
            dane Meta Pixel: zgodnie z ustawieniami retencji i zasadami Meta
            Platforms.
          </li>
          <li>
            dane Google Ads i cookies <code>_gcl_*</code>: zgodnie z
            ustawieniami retencji konta reklamowego i zasadami Google.
          </li>
        </ul>
      </LegalSection>
    </LegalShell>
  );
}
