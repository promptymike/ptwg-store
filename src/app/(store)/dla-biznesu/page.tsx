import { PlannerCatalog } from "@/components/planners/planner-catalog";
import { buildCanonicalMetadata } from "@/lib/seo";

export const metadata = buildCanonicalMetadata({
  title: "Narzędzia dla biznesu — grafik, salon i inwestycje",
  description: "Porównaj narzędzia Templify do grafiku zespołu, prowadzenia salonu i planowania budowy. Sprawdź demo przed zakupem.",
  path: "/dla-biznesu",
});

export default function BusinessPage() {
  return <PlannerCatalog audience="Firma i zespół" />;
}
