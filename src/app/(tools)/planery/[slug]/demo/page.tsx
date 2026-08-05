import { notFound } from "next/navigation";

import { AnalyticsProductView } from "@/components/analytics/analytics-product-view";
import { PlannerWorkspace } from "@/components/planners/planner-workspace";
import { getInteractivePlanner, interactivePlanners } from "@/data/interactive-planners";

export function generateStaticParams() {
  return interactivePlanners.map(({ slug }) => ({ slug }));
}

export default async function PlannerDemoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const planner = getInteractivePlanner(slug);
  if (!planner) notFound();
  return (
    <>
      <AnalyticsProductView
        id={planner.id}
        slug={planner.slug}
        name={planner.name}
        category={planner.category}
        price={planner.price}
      />
      <PlannerWorkspace planner={planner} demo />
    </>
  );
}
