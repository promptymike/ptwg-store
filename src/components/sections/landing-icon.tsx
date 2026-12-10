import {
  BookOpen, BriefcaseBusiness, ChartNoAxesCombined, Clock3, Dumbbell,
  HeartHandshake, HeartPulse, Lightbulb, ReceiptText, Target, WalletCards,
} from "lucide-react";

const icons = {
  wallet: WalletCards, receipt: ReceiptText, chart: ChartNoAxesCombined,
  target: Target, book: BookOpen, work: BriefcaseBusiness, time: Clock3,
  fitness: Dumbbell, family: HeartHandshake, health: HeartPulse, growth: Lightbulb,
};

export type LandingIconKind = keyof typeof icons;

export function LandingIcon({ kind, tone = "sage" }: { kind: LandingIconKind; tone?: "sage" | "peach" | "lavender" }) {
  const Icon = icons[kind];
  return (
    <span className={`landing-icon landing-icon--${tone}`} aria-hidden="true">
      <span className="landing-icon-paper" />
      <Icon strokeWidth={1.5} />
      <span className="landing-icon-dot" />
    </span>
  );
}
