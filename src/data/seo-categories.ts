import { getCategoryRouteBySlug } from "@/lib/category-routes";

export type CategoryFaq = {
  question: string;
  answer: string;
};

export type SeoCategoryContent = {
  slug: string;
  name: string;
  title: string;
  description: string;
  heading: string;
  introduction: string;
  startIntro: string;
  startSteps: string[];
  faqs: CategoryFaq[];
  relatedTerms: string[];
};

export const SEO_CATEGORIES: SeoCategoryContent[] = [
  {
    slug: "finanse-osobiste",
    name: "Finanse osobiste",
    title: "E-booki o finansach osobistych i domowym budżecie",
    description:
      "Praktyczne e-booki o budżecie domowym, oszczędzaniu i podstawach finansów. Uporządkuj pieniądze krok po kroku z materiałami online Templify.",
    heading: "Finanse osobiste bez zbędnego żargonu",
    introduction:
      "Ta kategoria pomaga uporządkować codzienne decyzje finansowe: od sprawdzenia, gdzie znikają pieniądze, przez plan wydatków, po spokojne budowanie oszczędności. Wybierz materiał dopasowany do etapu, na którym jesteś.",
    startIntro:
      "Nie musisz zmieniać całego systemu finansów jednego dnia. Zacznij od obszaru, który dziś zabiera Ci najwięcej spokoju.",
    startSteps: [
      "Jeśli dopiero zaczynasz, wybierz materiał o prostym budżecie domowym.",
      "Gdy budżet już działa, przejdź do oszczędzania i celów finansowych.",
      "Jeśli chcesz lepiej rozumieć inflację, kredyty lub emeryturę, sięgnij po przewodnik wyjaśniający podstawy gospodarki.",
    ],
    faqs: [
      {
        question: "Czy materiały są odpowiednie dla początkujących?",
        answer:
          "Tak. Opisy produktów wskazują poziom i zakres materiału, a przewodniki w tej kategorii zaczynają od praktycznych podstaw.",
      },
      {
        question: "Czy potrzebuję Excela lub specjalnego programu?",
        answer:
          "Nie w przypadku e-booków i materiałów PDF. Jeżeli produkt jest interaktywnym planerem, działa online w przeglądarce, a wymagania są opisane na jego stronie.",
      },
      {
        question: "Jak otrzymam dostęp po zakupie?",
        answer:
          "Kupione materiały pojawią się na koncie w bibliotece. Dostępny format i możliwość pobrania są zawsze podane na stronie konkretnego produktu.",
      },
    ],
    relatedTerms: ["budżet", "finanse", "oszczęd", "pieniądze"],
  },
  {
    slug: "produktywnosc-i-czas",
    name: "Produktywność i czas",
    title: "E-booki o produktywności i zarządzaniu czasem",
    description:
      "E-booki i planery o organizacji dnia, koncentracji, priorytetach i zarządzaniu czasem. Znajdź praktyczny system pracy dostępny online.",
    heading: "Produktywność i czas dopasowane do Twojego rytmu",
    introduction:
      "Dobre planowanie nie polega na wypełnianiu każdej minuty. Materiały w tej kategorii pomagają zobaczyć priorytety, ograniczyć chaos i zbudować sposób pracy, który można utrzymać także w trudniejszym tygodniu.",
    startIntro:
      "Wybierz narzędzie na podstawie realnej przeszkody, a nie liczby funkcji.",
    startSteps: [
      "Przy nadmiarze zadań zacznij od audytu czasu i prostego systemu priorytetów.",
      "Przy trudnościach z koncentracją wybierz materiał z krótkimi blokami pracy i miejscem na porządkowanie myśli.",
      "Jeśli system ma działać codziennie na kilku urządzeniach, sprawdź interaktywny planer online.",
    ],
    faqs: [
      {
        question: "Czym różni się e-book od interaktywnego planera?",
        answer:
          "E-book wyjaśnia metody i zawiera ćwiczenia, a planer online służy do codziennego zapisywania zadań i postępów. Format każdego produktu jest widoczny na jego stronie.",
      },
      {
        question: "Czy znajdę tu materiały dla osób z ADHD?",
        answer:
          "Tak, wybrane produkty są projektowane z myślą o trudnościach z koncentracją i planowaniem. Są narzędziami organizacyjnymi, a nie diagnozą ani poradą medyczną.",
      },
      {
        question: "Od którego produktu zacząć?",
        answer:
          "Zacznij od nazwania największej przeszkody: nadmiaru zadań, odkładania, braku priorytetów albo trudności z utrzymaniem rutyny. Opis produktu podpowiada, który problem rozwiązuje.",
      },
    ],
    relatedTerms: ["produktyw", "czas", "adhd", "organizac", "koncentr"],
  },
  {
    slug: "praca-i-kariera",
    name: "Praca i kariera",
    title: "E-booki o pracy, karierze i organizacji zawodowej",
    description:
      "Praktyczne e-booki o umowach, prawach pracownika, planowaniu pracy i rozwoju kariery. Konkretne materiały online bez zbędnego żargonu.",
    heading: "Praca i kariera w praktycznym ujęciu",
    introduction:
      "Zmiana pracy, wybór umowy czy organizacja grafiku wymagają konkretnych informacji. Zebrane tu materiały pomagają uporządkować decyzje zawodowe i przygotować pytania, które warto zadać pracodawcy lub zespołowi.",
    startIntro:
      "Najpierw określ, czy potrzebujesz wiedzy, narzędzia do organizacji, czy wsparcia w podjęciu decyzji.",
    startSteps: [
      "Przed podpisaniem umowy wybierz przewodnik porównujący warunki zatrudnienia.",
      "Przy pracy zmianowej zacznij od materiału lub planera, który porządkuje dostępność i obsadę.",
      "W rozwoju kariery skup się na jednym następnym kroku, zamiast planować cały rok naraz.",
    ],
    faqs: [
      {
        question: "Czy e-booki zastępują poradę prawną?",
        answer:
          "Nie. Materiały mają charakter edukacyjny i pomagają zrozumieć podstawowe pojęcia. Indywidualną sytuację prawną warto skonsultować ze specjalistą.",
      },
      {
        question: "Czy materiały odnoszą się do polskich realiów?",
        answer:
          "Zakres jest opisany na stronie każdego produktu. Produkty dotyczące umów i pracy wskazują, gdy odnoszą się do polskich form zatrudnienia.",
      },
      {
        question: "Czy materiały można pobrać?",
        answer:
          "Możliwość pobrania zależy od formatu. E-booki zwykle oferują dostęp online i PDF, natomiast planery interaktywne działają w przeglądarce.",
      },
    ],
    relatedTerms: ["praca", "karier", "umowa", "grafik", "pracownik"],
  },
  {
    slug: "zdrowie-i-dieta",
    name: "Zdrowie i dieta",
    title: "E-booki o zdrowiu, diecie i codziennych nawykach",
    description:
      "Materiały edukacyjne o planowaniu posiłków, diecie i codziennych nawykach. Sprawdź zakres e-booków i planerów online Templify.",
    heading: "Zdrowie i dieta: wiedza oraz codzienna organizacja",
    introduction:
      "W tej kategorii znajdziesz materiały pomagające planować posiłki, porządkować nawyki i lepiej rozumieć własne wybory. Treści mają charakter edukacyjny i nie zastępują indywidualnej konsultacji medycznej ani dietetycznej.",
    startIntro:
      "Zacznij od organizacji codzienności i wybierz materiał, którego zakres odpowiada Twojemu celowi.",
    startSteps: [
      "Do planowania tygodnia wybierz narzędzie z menu i listą zakupów.",
      "Przed wyborem poradnika przeczytaj pełny opis zakresu oraz zawartości.",
      "Jeśli masz chorobę, jesteś w ciąży lub przyjmujesz leki, decyzje zdrowotne skonsultuj z lekarzem albo dietetykiem.",
    ],
    faqs: [
      {
        question: "Czy materiały zawierają indywidualne zalecenia medyczne?",
        answer:
          "Nie. Są materiałami edukacyjnymi i organizacyjnymi. Nie zastępują diagnozy, leczenia ani indywidualnego planu żywieniowego.",
      },
      {
        question: "Czy planer posiłków działa na telefonie?",
        answer:
          "Interaktywne planery działają online w przeglądarce. Szczegóły dostępu i obsługiwane funkcje znajdziesz na stronie wybranego planera.",
      },
      {
        question: "Jak sprawdzić, co dokładnie zawiera e-book?",
        answer:
          "Na stronie produktu zobaczysz liczbę stron, format i listę rzeczywistych materiałów lub sekcji dołączonych do produktu.",
      },
    ],
    relatedTerms: ["zdrow", "dieta", "posił", "żywien", "nawyk"],
  },
  {
    slug: "fitness-i-ruch",
    name: "Fitness i ruch",
    title: "E-booki o fitnessie, ruchu i treningu w domu",
    description:
      "Praktyczne e-booki o ruchu, budowaniu nawyku i treningu w domu. Sprawdź programy, zakres ćwiczeń i dostępne materiały online.",
    heading: "Fitness i ruch w warunkach, które naprawdę masz",
    introduction:
      "Materiały w tej kategorii pomagają przełożyć cel na prosty plan ruchu możliwy do wykonania w domu. Zawsze sprawdź poziom, zakres ćwiczeń i wymagany sprzęt opisany przy produkcie.",
    startIntro:
      "Najlepszy plan to taki, który odpowiada Twojej aktualnej sprawności i mieści się w tygodniu.",
    startSteps: [
      "Sprawdź poziom trudności oraz listę potrzebnego sprzętu.",
      "Wybierz krótszy plan, jeśli dopiero budujesz regularność.",
      "W razie bólu, urazu lub ograniczeń zdrowotnych skonsultuj bezpieczny zakres ruchu ze specjalistą.",
    ],
    faqs: [
      {
        question: "Czy potrzebuję sprzętu do ćwiczeń?",
        answer:
          "To zależy od produktu. Materiały bez sprzętu mają tę informację w nazwie lub opisie, a szczegółowy zakres znajdziesz na stronie produktu.",
      },
      {
        question: "Czy program jest odpowiedni dla początkujących?",
        answer:
          "Sprawdź opis poziomu i zawartość konkretnego materiału. Przy chorobach, urazach lub dłuższej przerwie warto wcześniej skonsultować aktywność ze specjalistą.",
      },
      {
        question: "W jakim formacie otrzymam plan?",
        answer:
          "Format jest widoczny przy każdym produkcie. E-booki oferują materiały online i możliwość pobrania zgodnie z opisem produktu.",
      },
    ],
    relatedTerms: ["fitness", "trening", "ruch", "ćwicz"],
  },
  {
    slug: "macierzynstwo-i-rodzina",
    name: "Macierzyństwo i rodzina",
    title: "E-booki o macierzyństwie i organizacji rodziny",
    description:
      "Praktyczne e-booki i planery dla rodziców: organizacja domu, ciąża, wyprawka i rodzinny tydzień. Sprawdź materiały dostępne online.",
    heading: "Macierzyństwo i rodzina z większą przestrzenią na codzienność",
    introduction:
      "Rodzinna logistyka i przygotowanie do nowych etapów potrafią przytłoczyć. Te materiały zbierają checklisty, plany i wiedzę w jednym miejscu. Treści dotyczące ciąży i zdrowia są edukacyjne i nie zastępują opieki medycznej.",
    startIntro:
      "Wybierz materiał dotyczący najbliższego etapu, zamiast próbować planować wszystko jednocześnie.",
    startSteps: [
      "Do rodzinnej logistyki wybierz planer kalendarza, obowiązków i ważnych kontaktów.",
      "Przy przygotowaniach do narodzin zacznij od checklist i zakresu odpowiadającego aktualnemu etapowi.",
      "Pytania dotyczące zdrowia w ciąży, porodu lub dziecka omawiaj z lekarzem albo położną.",
    ],
    faqs: [
      {
        question: "Czy poradnik o ciąży zastępuje opiekę lekarza lub położnej?",
        answer:
          "Nie. To materiał edukacyjny i organizacyjny. Decyzje dotyczące badań, suplementacji, porodu i zdrowia należy konsultować z osobą prowadzącą ciążę.",
      },
      {
        question: "Czy materiały nadają się dla całej rodziny?",
        answer:
          "Planery rodzinne służą do wspólnej organizacji, a zakres e-booków zależy od konkretnego tematu. Szczegóły znajdziesz w opisie produktu.",
      },
      {
        question: "Czy dostęp działa na telefonie?",
        answer:
          "Materiały online i interaktywne planery można otwierać w przeglądarce. Dokładny sposób korzystania jest opisany na stronie produktu.",
      },
    ],
    relatedTerms: ["rodzin", "macierzy", "ciąża", "dziecko", "posił"],
  },
  {
    slug: "mindset-i-rozwoj-osobisty",
    name: "Mindset i rozwój osobisty",
    title: "E-booki o mindset i rozwoju osobistym",
    description:
      "Praktyczne e-booki o celach, nawykach, motywacji i rozwoju osobistym. Wybierz materiał, który pomaga przełożyć refleksję na działanie.",
    heading: "Rozwój osobisty oparty na konkretnym następnym kroku",
    introduction:
      "Ta kategoria łączy refleksję z praktyką. Zamiast obiecywać natychmiastową zmianę, materiały pomagają nazwać cel, zauważyć przeszkody i zaplanować małe działania możliwe do powtórzenia.",
    startIntro:
      "Zacznij od jednego obszaru, który chcesz uporządkować w najbliższych tygodniach.",
    startSteps: [
      "Nazwij konkretną sytuację, którą chcesz zmienić.",
      "Wybierz materiał zawierający ćwiczenia lub plan działania, nie tylko teorię.",
      "Po pierwszym tygodniu sprawdź, co działa, i uprość system zamiast go porzucać.",
    ],
    faqs: [
      {
        question: "Czy materiały zawierają ćwiczenia praktyczne?",
        answer:
          "Lista zawartości na stronie każdego produktu pokazuje, czy otrzymujesz workbook, checklisty, pytania do refleksji lub plan działania.",
      },
      {
        question: "Jak wybrać temat na początek?",
        answer:
          "Wybierz jeden problem, który pojawia się regularnie, na przykład brak priorytetów, trudność z utrzymaniem nawyku albo niejasny cel.",
      },
      {
        question: "Czy dostęp jest bezterminowy?",
        answer:
          "Warunki dostępu są podane przy produkcie. Zakupione materiały cyfrowe trafiają do biblioteki przypisanej do konta.",
      },
    ],
    relatedTerms: ["mindset", "rozwój", "nawyk", "motyw", "cel"],
  },
];

export function getSeoCategory(slug: string) {
  const route = getCategoryRouteBySlug(slug);
  if (!route) return null;
  return SEO_CATEGORIES.find((category) => category.slug === route.slug) ?? null;
}
