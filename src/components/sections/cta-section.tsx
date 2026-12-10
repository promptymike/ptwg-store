import Link from "next/link";

export function CtaSection() {
  return (
    <section className="shell landing-help pb-12 pt-2 sm:pb-16">
      <div className="flex flex-col justify-between gap-4 border-t border-border pt-8 sm:flex-row sm:items-center">
        <div><h2 className="text-xl font-semibold">Masz pytanie o planer?</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Napisz, jakich funkcji potrzebujesz lub z czym masz trudność.</p></div>
        <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold"><a href="mailto:kontakt@templify.pl" className="underline underline-offset-4">kontakt@templify.pl</a><Link href="/pomoc" className="underline underline-offset-4">Pomoc po zakupie</Link></div>
      </div>
    </section>
  );
}
