import { NewsletterForm } from "@/components/newsletter/newsletter-form";
import { LandingIcon } from "@/components/sections/landing-icon";

export function NewsletterSection() {
  return (
    <section className="shell section-space">
      <div className="landing-newsletter grid gap-8 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-2 lg:gap-16 lg:p-10">
        <div>
          <div className="mb-6 flex items-center gap-5"><LandingIcon kind="book" tone="peach" /><p className="text-xs font-semibold uppercase tracking-[.16em]">Newsletter Templify</p></div>
          <h2 className="mt-4 max-w-md text-3xl font-semibold sm:text-4xl">Próbka e-booka na dobry początek.</h2>
          <p className="mt-4 max-w-md text-sm leading-7 text-muted-foreground">Po zapisie wyślemy Ci próbkę e-booka i kod −15% na pierwszy zakup. Później najwyżej jeden e-mail tygodniowo. Możesz wypisać się jednym kliknięciem.</p>
        </div>
        <div className="self-center"><NewsletterForm source="home_newsletter_discount" /></div>
      </div>
    </section>
  );
}
