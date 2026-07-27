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
  { href: "#s3", num: "§3", label: "Analityka po zgodzie" },
  { href: "#s4", num: "§4", label: "Zarządzanie zgodą" },
  { href: "#s5", num: "§5", label: "Okresy przechowywania" },
];

export function PolitykaCookiesContent() {
  return (
    <LegalShell
      eyebrow="Dokument prawny"
      title="Polityka cookies"
      lead="Wyjaśniamy, jakie pliki cookies i podobne technologie wykorzystuje templify.pl oraz jak możesz zarządzać zgodą."
      effectiveDate="27 lipca 2026 r."
    >
      <LegalToc items={toc} />

      <LegalSection id="s1" num="§1" title="Zakres dokumentu">
        <p>
          Serwis korzysta z plików cookies oraz pamięci przeglądarki, takiej jak{" "}
          <code>localStorage</code>, aby utrzymać sesję, koszyk, preferencje i —
          wyłącznie po zgodzie — mierzyć korzystanie ze strony.
        </p>
        <p>
          Obecnie nie uruchamiamy cookies reklamowych ani narzędzi remarketingowych.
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

      <LegalSection id="s3" num="§3" title="Analityka po zgodzie">
        <p>
          Po zaznaczeniu kategorii analitycznej możemy uruchomić Plausible
          Analytics, Vercel Web Analytics oraz własne pomiary zdarzeń sklepu.
          Służą one do oceny działania stron i ścieżki zakupowej.
        </p>
        <p>
          Zakres może obejmować odwiedzoną stronę, przybliżone dane techniczne,
          źródło wejścia, identyfikator losowy oraz zdarzenia takie jak dodanie
          produktu do koszyka. Nie zapisujemy w tych zdarzeniach treści hasła
          ani danych karty płatniczej.
        </p>
      </LegalSection>

      <LegalSection id="s4" num="§4" title="Zarządzanie zgodą">
        <p>
          Zgodę analityczną można zaakceptować albo odrzucić bez utraty dostępu
          do sklepu. Wycofanie zgody działa na przyszłość i usuwa lokalne
          identyfikatory analityczne zapisane przez Templify.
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
        </ul>
      </LegalSection>
    </LegalShell>
  );
}
