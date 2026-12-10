import { Plus } from "lucide-react";
import Link from "next/link";
import type { FaqItem } from "@/types/store";

export function FaqSection({ faqs }: { faqs: FaqItem[] }) {
  if (faqs.length === 0) return null;
  return (
    <section id="faq" className="shell section-space">
      <div className="grid gap-5 lg:grid-cols-[.65fr_1.35fr] lg:gap-12">
        <div><h2 className="text-3xl font-semibold sm:text-4xl">Przed zakupem</h2><p className="mt-3 text-sm text-muted-foreground"><Link href="/pomoc" className="inline-flex min-h-11 items-center underline underline-offset-4">Więcej odpowiedzi i kontakt →</Link></p></div>
        <div>
          {faqs.map((faq) => (
            <details key={faq.id} name="purchase-faq" className="group border-b border-border py-4 first:border-t">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-base font-medium [&::-webkit-details-marker]:hidden">
                {faq.question}<Plus className="size-4 shrink-0 text-muted-foreground group-open:rotate-45" aria-hidden />
              </summary>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
