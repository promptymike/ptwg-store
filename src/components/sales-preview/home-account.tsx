"use client";

import { createContext, useContext, useEffect, useState, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { SiteHeader, type SiteHeaderProfile } from "@/components/layout/site-header";
import { WishlistSync } from "@/components/products/wishlist-sync";
import { TesterFeedbackWidget } from "@/components/testing/tester-feedback-widget";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { SalesPurchase } from "./sales-preview-client";

type HomeAccount = {
  profile: SiteHeaderProfile;
  ownsFinance: boolean;
  library: Array<{ id: string; name: string; href: string; opensInNewTab: boolean }>;
};

const HomeAccountContext = createContext<HomeAccount | null>(null);

export function HomeAccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<HomeAccount | null>(null);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    let activeUser: string | null = null;
    let controller: AbortController | undefined;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user.id ?? null;
      if (user === activeUser) return;
      activeUser = user;
      controller?.abort();
      setAccount(null);
      if (!user) return;

      controller = new AbortController();
      const { signal } = controller;
      fetch("/api/account/home", { cache: "no-store", signal })
        .then((response) => response.ok ? response.json() as Promise<HomeAccount | null> : null)
        .then((data) => { if (!signal.aborted) setAccount(data); })
        .catch(() => undefined);
    });

    return () => {
      subscription.unsubscribe();
      controller?.abort();
    };
  }, []);

  return <HomeAccountContext.Provider value={account}>{children}</HomeAccountContext.Provider>;
}

export function HomeHeader({ hasBlogPosts }: { hasBlogPosts: boolean }) {
  const account = useContext(HomeAccountContext);
  return <SiteHeader profile={account?.profile} hasBlogPosts={hasBlogPosts} />;
}

export function HomePurchase(props: Omit<ComponentProps<typeof SalesPurchase>, "isOwned">) {
  const account = useContext(HomeAccountContext);
  return <SalesPurchase {...props} isOwned={account?.ownsFinance ?? false} />;
}

export function HomeMember({ preview }: { preview: boolean }) {
  const account = useContext(HomeAccountContext);
  if (!account) return null;

  return <>
    {!preview && <WishlistSync />}
    {!preview && account.profile.isTester && <TesterFeedbackWidget />}
    <section className="sales-member sales-shell" aria-label="Twoje produkty">
      <div>
        <strong>Wróć do swoich planerów</strong>
        <nav aria-label="Twoje konto">
          <Link href="/biblioteka">Moja biblioteka</Link>
          <Link href="/konto">Ustawienia konta</Link>
          {account.profile.isAdmin && <Link href="/admin">Panel administracyjny</Link>}
        </nav>
      </div>
      {account.library.length > 0 && <div className="sales-member-products">
        {account.library.map((item) => <Link key={item.id} href={item.href}
          target={item.opensInNewTab ? "_blank" : undefined}
          rel={item.opensInNewTab ? "noopener noreferrer" : undefined}>
          {item.name}<ArrowUpRight size={15} />
        </Link>)}
      </div>}
    </section>
  </>;
}
