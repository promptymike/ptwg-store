import Link from "next/link";
import { getSiteSettingsSnapshot } from "@/lib/supabase/store";
import { legalSellerName } from "@/components/legal/legal-identity";
import { BrandLogo } from "@/components/brand/brand-logo";
import { CookieSettingsButton } from "@/components/compliance/cookie-settings-button";

const links = [
  { href: "/planery", label: "Planery" },
  { href: "/biblioteka", label: "Moja biblioteka" },
  { href: "/pomoc", label: "Pomoc i kontakt" },
] as const;

export async function SiteFooter() {
  const identity = await getSiteSettingsSnapshot();
  return (
    <footer className="site-footer border-t border-border/60">
      <div className="shell py-7 sm:py-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/" aria-label="Templify — strona główna" className="inline-flex w-fit">
            <BrandLogo iconClassName="size-8 rounded-lg" textClassName="text-xl" />
          </Link>
          <nav aria-label="Linki w stopce" className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
            {links.map(link => <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center transition hover:text-foreground">{link.label}</Link>)}
          </nav>
        </div>
        <div className="mt-4 flex flex-col-reverse gap-3 border-t border-border/50 pt-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1"><p>© {new Date().getFullYear()} Templify · {legalSellerName(identity)}</p>
            {identity.businessAddress && <p>{identity.businessAddress}</p>}
            <a href={`mailto:${identity.supportEmail}`} className="underline underline-offset-4">{identity.supportEmail}</a>
          </div>
          <nav aria-label="Dokumenty i prywatność" className="flex flex-wrap items-center gap-x-5 gap-y-1 [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center [&>button]:min-h-11">
            <Link href="/regulamin" className="hover:text-foreground">Regulamin i dane sprzedawcy</Link>
            <Link href="/polityka-prywatnosci" className="hover:text-foreground">Prywatność</Link>
            <CookieSettingsButton />
          </nav>
        </div>
      </div>
    </footer>
  );
}
