"use client";

import { usePathname } from "next/navigation";

import {
  OnboardingTour,
  type OnboardingStep,
} from "@/components/onboarding/onboarding-tour";

const STORE_STEPS: OnboardingStep[] = [
  {
    title: "Wybierz planer dla siebie",
    body: "W sekcji Planery znajdziesz narzędzia do codziennych spraw. Grafiki zespołu, wizyty i inwestycje mają osobną sekcję Dla biznesu.",
    href: "/planery",
    hrefLabel: "Przeglądaj katalog",
  },
  {
    title: "Sprawdź demo przed zakupem",
    body: 'Na stronie planera wybierz „Sprawdź darmowe demo”. Otworzysz działający planer z przykładowymi danymi i sprawdzisz, czy odpowiada Twoim potrzebom.',
  },
  {
    title: "Koszyk i bezpieczna płatność",
    body: "Klik w ikonę koszyka u góry → mini koszyk z boku, edytujesz ilości lub idziesz do kasy. Płatność obsługuje zewnętrzny operator, a potwierdzenie trafia na e-mail.",
    href: "/koszyk",
    hrefLabel: "Otwórz koszyk",
  },
  {
    title: "Twoje produkty w bibliotece",
    body: "Po opłaceniu zamówienia otworzysz planer z biblioteki. W tym samym miejscu znajdziesz też wszystkie wcześniej kupione materiały.",
    href: "/biblioteka",
    hrefLabel: "Otwórz bibliotekę",
  },
  {
    title: "Wróć do swoich planów",
    body: "Otwieraj kupiony planer po zalogowaniu, z biblioteki. Twoje zmiany zapisują się na koncie — zwracaj uwagę na status zapisu przed zamknięciem planera.",
  },
];

export function StoreOnboardingTour() {
  // Library has its own empty state. Never overlay purchased tools with the shopping tour.
  const path = usePathname();
  if (path === "/biblioteka") return null;
  return (
    <OnboardingTour
      id="store-tour-v1"
      intro={{
        eyebrow: "Witaj w Templify",
        title: "Gdzie znajdziesz swoje planery",
        body: "Krótko o demo, zakupach i Twojej bibliotece. Możesz pominąć w każdej chwili (Esc albo X) — samouczek pokazuje się tylko raz.",
      }}
      steps={STORE_STEPS}
    />
  );
}
