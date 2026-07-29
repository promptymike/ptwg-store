export const SEO_CATEGORY_ROUTES = [
  { slug: "finanse-osobiste", name: "Finanse osobiste" },
  { slug: "produktywnosc-i-czas", name: "Produktywność i czas" },
  { slug: "praca-i-kariera", name: "Praca i kariera" },
  { slug: "zdrowie-i-dieta", name: "Zdrowie i dieta" },
  { slug: "fitness-i-ruch", name: "Fitness i ruch" },
  { slug: "macierzynstwo-i-rodzina", name: "Macierzyństwo i rodzina" },
  {
    slug: "mindset-i-rozwoj-osobisty",
    name: "Mindset i rozwój osobisty",
  },
] as const;

export type SeoCategoryRoute = (typeof SEO_CATEGORY_ROUTES)[number];

export function getCategoryRouteByName(name: string) {
  return SEO_CATEGORY_ROUTES.find((category) => category.name === name) ?? null;
}

export function getCategoryRouteBySlug(slug: string) {
  return SEO_CATEGORY_ROUTES.find((category) => category.slug === slug) ?? null;
}

export function getCategoryPath(name: string) {
  const category = getCategoryRouteByName(name);
  return category
    ? `/kategorie/${category.slug}`
    : `/produkty?kategoria=${encodeURIComponent(name)}`;
}
