import type { BlogPostSummary } from "@/lib/supabase/blog";
import type { Product } from "@/types/store";

const PLANNER_CATEGORY_PATHS: Record<string, string> = {
  "Finanse osobiste": "/kategorie/finanse-osobiste",
  Produktywność: "/kategorie/produktywnosc-i-czas",
  Rodzina: "/kategorie/macierzynstwo-i-rodzina",
  "Zdrowie i dieta": "/kategorie/zdrowie-i-dieta",
  "Zarządzanie zespołem": "/kategorie/praca-i-kariera",
  "Salon beauty": "/kategorie/praca-i-kariera",
  "Budowa i remont": "/kategorie/praca-i-kariera",
};

export type ProductFaq = {
  id: string;
  question: string;
  answer: string;
};

export function buildProductSeoDescription(product: Product) {
  const benefit = product.heroNote?.trim() || product.shortDescription.trim();
  return `${product.name} to ${product.format.toLocaleLowerCase("pl-PL")} dla osób, które chcą uporządkować obszar: ${product.category.toLocaleLowerCase("pl-PL")}. ${benefit}. Dostęp online po zakupie.`;
}

export function getProductFaqs(product: Product): ProductFaq[] {
  const included =
    product.includes.length > 0
      ? product.includes.slice(0, 5).join(", ")
      : `materiał opisany jako ${product.format}`;

  return [
    {
      id: `${product.id}-what`,
      question: `Czym jest ${product.name}?`,
      answer: `${product.name} to produkt cyfrowy w formacie ${product.format}. ${product.shortDescription}`,
    },
    {
      id: `${product.id}-audience`,
      question: `Dla kogo jest ${product.name}?`,
      answer: `Materiał jest przeznaczony dla osób, które chcą uporządkować obszar „${product.category}” i pracować nad celem opisanym jako: ${product.heroNote || product.shortDescription}`,
    },
    {
      id: `${product.id}-contents`,
      question: "Co dokładnie otrzymuję?",
      answer: `W produkcie znajdują się: ${included}. Produkt ma ${product.pages} stron, a jego format to ${product.format}.`,
    },
    {
      id: `${product.id}-access`,
      question: "Jak działa dostęp po zakupie?",
      answer: `Po opłaceniu zamówienia produkt pojawi się w bibliotece przypisanej do konta. Sposób korzystania odpowiada formatowi „${product.format}”; dostęp online jest możliwy po zalogowaniu.`,
    },
  ];
}

export function getRelatedBlogPosts(
  posts: BlogPostSummary[],
  terms: string[],
  limit = 3,
) {
  const normalizedTerms = terms
    .map((term) => term.trim().toLocaleLowerCase("pl-PL"))
    .filter((term) => term.length >= 3);

  return posts
    .map((post) => {
      const searchable = [
        post.title,
        post.excerpt,
        ...post.tags,
      ]
        .join(" ")
        .toLocaleLowerCase("pl-PL");
      const score = normalizedTerms.reduce(
        (total, term) => total + (searchable.includes(term) ? 1 : 0),
        0,
      );
      return { post, score };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map(({ post }) => post);
}

export function getPlannerCategoryPath(category: string) {
  return PLANNER_CATEGORY_PATHS[category] ?? "/planery";
}
