import type { Metadata } from "next";
import { buildCanonicalMetadata } from "@/lib/seo";
import { SalesHome } from "@/components/sales-preview/sales-home";

export const metadata: Metadata = buildCanonicalMetadata({
  title: "Planer Finansów i planery online do codziennych spraw",
  description:
    "Zaplanuj budżet, zapisuj wydatki i śledź cele w Planerze Finansów. Wypróbuj bezpłatne demo planerów Templify na telefonie i komputerze.",
  path: "/",
  image: "/opengraph-image",
});

export default function HomePage() {
  return <SalesHome />;
}
