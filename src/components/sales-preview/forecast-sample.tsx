"use client";

import { CampaignLink } from "@/components/analytics/campaign-link";
import { countFunnelEvent } from "@/lib/funnel-client";
import { Plus, RotateCcw, ArrowUpRight, Utensils } from "lucide-react";
import Image from "next/image";
import { exampleExpenses, exampleFoodLimit } from "@/lib/planners/finance-example";
import { useEffect, useState } from "react";
import { useAnalytics } from "@/components/analytics/analytics-provider";

const number = new Intl.NumberFormat("pl-PL", { useGrouping: "always" });
const productSlug = "planer-finansow";

export function FinanceDemoLink({ preview }: { preview: boolean }) {
  const { track } = useAnalytics();
  return <CampaignLink className="finance-demo-link" href="/planery/planer-finansow/demo"
    onClick={() => { if (!preview) track("cta_click", { surface: "home_forecast_demo", product_slug: productSlug }); }}>
    Sprawdź demo <ArrowUpRight size={17} aria-hidden />
  </CampaignLink>;
}

export function ForecastSample({ preview, initialDay }: { preview: boolean; initialDay: string }) {
  const [date, setDate] = useState(() => new Date(initialDay + "T12:00:00"));
  useEffect(() => { setDate(new Date()); }, []);
  useEffect(() => {
    if (!preview && window.location.pathname === "/") countFunnelEvent("lp_view");
  }, [preview]);
  const month = date.toLocaleDateString("pl-PL", { month: "long" });
  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const [included, setIncluded] = useState(false);
  const { track } = useAnalytics();
  const purchase = included ? 85 : 0;
  const spent = exampleExpenses.reduce((total, item) => total + item.amount, purchase);
  const foodRemaining = exampleFoodLimit - exampleExpenses.filter(item => item.category === "Jedzenie").reduce((total, item) => total + item.amount, purchase);
  // The planner projects the current daily rate over the whole month.
  const forecast = Math.round(spent / date.getDate() * daysInMonth);

  function togglePurchase() {
    if (!preview && !included) {
      if (window.location.pathname === "/") countFunnelEvent("mini_demo_85");
      track("cta_click", { surface: "home_forecast_sample", product_slug: productSlug });
    }
    setIncluded(!included);
  }

  return <section className="forecast-scene" aria-label="Wypróbuj prognozę na przykładowych danych">
    <Image className="hero-screen" alt="" width={1400} height={1008} sizes="(max-width:760px) 1px, 38vw" src="/previews/finance-sales/workspace-light.webp" />
    <div className="forecast-panel">
      <div className="forecast-dateline"><span>Przykładowy budżet</span><span>{date.toLocaleDateString("pl-PL", {day:"numeric", month:"long"})}</span></div>
      <p className="forecast-caption">Prognoza wydatków · {month}</p>
      <div className="forecast-amount">{number.format(forecast)}<span> zł</span></div>
      <p className="forecast-spent">Wydano do dziś <b>{number.format(spent)} zł</b></p>
      <div className="forecast-category"><Utensils size={16} aria-hidden /><span>Na jedzenie zostało</span><b>{number.format(foodRemaining)} zł</b></div>
      <div className="forecast-limit"><span style={{ width: `${(exampleFoodLimit - foodRemaining) / exampleFoodLimit * 100}%` }} /></div>
      <p className="forecast-limit-label">Limit na jedzenie · {number.format(exampleFoodLimit)} zł</p>
      <button type="button" className="forecast-trigger" onClick={togglePurchase} aria-pressed={included}>
        {included ? <RotateCcw size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
        {included ? "Cofnij zakupy za 85 zł" : "Dodaj zakupy za 85 zł"}
      </button>
      <span className="sr-only" role="status">{`Prognoza wynosi ${forecast} zł. Na jedzenie zostaje ${foodRemaining} zł.`}</span>
    </div>
  </section>;
}
