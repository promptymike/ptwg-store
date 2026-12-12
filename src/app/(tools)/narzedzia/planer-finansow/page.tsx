import { connection } from "next/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { FinanceWorkspace } from "@/components/planners/finance-owned/finance-workspace";
import { PlannerWorkspace } from "@/components/planners/planner-workspace";
import { getInteractivePlanner } from "@/data/interactive-planners";
import { createPlannerEmbedAccessToken } from "@/lib/planners/embed-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Planer Finansów — mój interaktywny planer",
  robots: { index: false, follow: false },
};

export default async function OwnedFinancePage() {
  // Never prerender the unauthenticated redirect, even in builds without a Supabase URL.
  await connection();
  const slug = "planer-finansow";
  const planner = getInteractivePlanner(slug);
  if (!planner) notFound();

  const supabase = await createSupabaseServerClient();
  const user = (await supabase?.auth.getUser())?.data.user;
  if (!supabase || !user) redirect(`/logowanie?next=${encodeURIComponent("/narzedzia/planer-finansow")}`);
  const { data: access } = await supabase.from("library_items")
    .select("id").eq("user_id", user.id).eq("product_id", planner.id).maybeSingle();
  if (!access) redirect("/planery/planer-finansow?dostep=brak");

  const props = { ownerId: user.id, embedAccessToken: createPlannerEmbedAccessToken({ slug }) };
  if (process.env.FINANCE_OWNED_V2_ENABLED === "false") {
    return <PlannerWorkspace planner={planner} {...props} />;
  }
  return <FinanceWorkspace key={props.embedAccessToken} {...props} />;
}
