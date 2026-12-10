import { PlannerCatalog } from "@/components/planners/planner-catalog";
import { buildCanonicalMetadata } from "@/lib/seo";

export const metadata = buildCanonicalMetadata({
  title: "Planery online do budżetu, domu i codziennych spraw",
  description: "Porównaj planery Templify do finansów, zadań, rodziny, posiłków i podróży. Sprawdź działające demo przed zakupem.",
  path: "/planery",
  image: "/api/social/planery",
});

export default function PlannersPage() {
  return <PlannerCatalog audience="Życie i dom" />;
}
