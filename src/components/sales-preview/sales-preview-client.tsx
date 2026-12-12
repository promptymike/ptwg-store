"use client";

import Image from "next/image";
import Link from "next/link";
import { CampaignLink } from "@/components/analytics/campaign-link";
import { useRouter } from "next/navigation";
import { withCampaignTags } from "@/lib/attribution";
import { countFunnelEvent } from "@/lib/funnel-client";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { ArrowRight, Check, Maximize2, Menu, ShoppingBag, X } from "lucide-react";
import { useCart, type CartProductSnapshot } from "@/components/cart/cart-provider";
import { OPEN_MINI_CART_EVENT, requestMiniCartOpen } from "@/lib/cart-ui";
import { formatCurrency } from "@/lib/format";
import { MiniCart } from "@/components/cart/mini-cart";
import { useAnalytics } from "@/components/analytics/analytics-provider";
import { PURCHASES_ENABLED, PURCHASES_UNAVAILABLE_MESSAGE } from "@/lib/purchase-availability";

export function SalesMobileMenu({ children }: { children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    // Safari can blur the summary without focusing a tapped link. Keep the
    // panel open until that click arrives; close only on an actual outside target.
    const closeOutside = (event: Event) => {
      if (event.target instanceof Node && menu.current?.open && !menu.current.contains(event.target)) {
        menu.current.open = false;
      }
    };
    document.addEventListener("pointerdown", closeOutside, true);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      document.removeEventListener("focusin", closeOutside);
    };
  }, []);
  return <details ref={menu} className="sales-mobile-menu"
    onKeyDown={event => {
      if (event.key === "Escape" && menu.current?.open) {
        menu.current.open = false;
        menu.current.querySelector("summary")?.focus();
      }
    }}>
    <summary aria-label="Menu główne"><Menu className="sales-menu-open-icon" size={21} aria-hidden="true" /><X className="sales-menu-close-icon" size={21} aria-hidden="true" /></summary>
    <div className="sales-mobile-panel" onClick={event => {
      if ((event.target as HTMLElement).closest("a") && menu.current) menu.current.open = false;
    }}>{children}</div>
  </details>;
}

const views = [
  { id: "budget", label: "Budżet", title: "Na jedzenie zostało 780 zł.", text: "Z planowanych 1200 zł wydano 420 zł. Każda kategoria pokazuje, ile budżetu masz jeszcze do wykorzystania.", alt: "Prawdziwy widok budżetu: wydatki 2400 zł z limitu 3700 zł, podział na rachunki, jedzenie i transport" },
  { id: "transactions", label: "Wydatki", title: "Wydatki zebrane w jednym miejscu.", text: "Wpisujesz wydatki i przypisujesz je do kategorii. Wszystkie kwoty masz pod ręką.", alt: "Fragment listy wydatków: rachunki 1800 zł, zakupy spożywcze 420 zł i paliwo 180 zł" },
  { id: "goals", label: "Cele", title: "3500 zł bliżej poduszki finansowej.", text: "Cel: 10 000 zł. Na tym przykładzie odłożono już 35% kwoty. Dodaj własny cel i zapisuj kolejne wpłaty.", alt: "Cel w prawdziwym planerze: poduszka finansowa, odłożone 3500 z 10000 zł, postęp 35 procent" },
];

export function SalesGallery() {
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const backdropPointerDown = useRef(false);
  const openDialog = (event: MouseEvent<HTMLButtonElement>) => {
    // Safari does not focus buttons on pointer activation. Give the native
    // dialog a stable focus target to return to when any close action runs.
    event.currentTarget.focus({ preventScroll: true });
    dialog.current?.showModal();
  };
  const view = views[active];
  return <div className="sales-gallery">
    <div className="sales-gallery-stage">
      <div className="sales-gallery-top"><span>Zajrzyj do planera</span><button type="button" onClick={openDialog} aria-label="Powiększ widok planera"><Maximize2 size={15} /><span>Powiększ</span></button></div>
      <div className="sales-view-controls" aria-label="Wybierz widok planera">{views.map((item, index) => <button key={item.id} type="button" aria-pressed={index === active} aria-controls="sales-product-view" onClick={() => setActive(index)}>{item.label}</button>)}</div>
      <figure id="sales-product-view">
        <button className="sales-screen" type="button" onClick={openDialog} aria-label={`Powiększ podgląd produktu: ${view.label}`}>
          {views.map((item, index) => <picture key={item.id} hidden={index !== active}>
            <source media="(max-width: 520px)" srcSet={`/previews/finance-sales/${item.id}-detail-mobile.webp`} />
            <Image src={`/previews/finance-sales/${item.id}-detail-desktop.webp`} alt={item.alt} width={1014} height={441} loading="eager" fetchPriority={index === 0 ? "high" : "auto"} unoptimized />
          </picture>)}
        </button>
        <figcaption>Rzeczywisty widok planera. Przykładowe dane.</figcaption>
      </figure>
    </div>
    <div className="sales-view-description" aria-live="polite" aria-atomic="true"><h3>{view.title}</h3><p>{view.text}</p></div>
    <dialog ref={dialog} className="sales-dialog sales-image-dialog" aria-label="Powiększony widok Planera Finansów"
      onPointerDown={event => {
        const rect = event.currentTarget.getBoundingClientRect();
        backdropPointerDown.current = event.target === event.currentTarget && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom);
      }}
      onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (backdropPointerDown.current && event.target === event.currentTarget && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) event.currentTarget.close();
        backdropPointerDown.current = false;
      }}>
      <div className="sales-dialog-header"><span>{view.label} · przykładowe dane</span><form method="dialog"><button type="submit" aria-label="Zamknij podgląd"><X size={20} aria-hidden="true" /><span>Zamknij</span></button></form></div>
      <div className="sales-image-scroll"><Image src={`/previews/finance-sales/${view.id}.webp`} alt={view.alt} width={1830} height={1020} unoptimized /></div>
      <div className="sales-dialog-footer"><p>To podgląd. W <CampaignLink href="/planery/planer-finansow/demo">bezpłatnym demo</CampaignLink> możesz samodzielnie dodać wydatek.</p><form method="dialog"><button type="submit">Wróć do strony</button></form></div>
    </dialog>
  </div>;
}

export function SalesCart({ preview = false }: { preview?: boolean }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { items, totalItems, subtotal, removeItem } = useCart();
  useEffect(() => {
    const open = () => { if (preview) { if (!dialog.current?.open) dialog.current?.showModal(); } else setOpen(true); };
    window.addEventListener(OPEN_MINI_CART_EVENT, open);
    return () => window.removeEventListener(OPEN_MINI_CART_EVENT, open);
  }, [preview]);
  if (!preview) return <>
    <button type="button" className="sales-cart-trigger" onClick={() => setOpen(true)} aria-label={`Koszyk (${totalItems})`}><ShoppingBag size={18} /><span>{totalItems > 0 ? totalItems : 'Koszyk'}</span></button>
    <MiniCart open={open} onClose={() => setOpen(false)} />
  </>;
  return <>
    <button type="button" className="sales-cart-trigger" onClick={() => dialog.current?.showModal()} aria-label={`Koszyk (${totalItems})`}><ShoppingBag size={18} /><span>{totalItems > 0 ? totalItems : 'Koszyk'}</span></button>
    <dialog ref={dialog} className="sales-dialog sales-cart-dialog" aria-labelledby="sales-cart-title">
      <div className="sales-dialog-header"><h2 id="sales-cart-title">Twój koszyk</h2><form method="dialog"><button type="submit" aria-label="Zamknij koszyk"><X size={20} aria-hidden="true" /></button></form></div>
      {items.length ? <><div className="sales-cart-items">{items.map(item => <div key={item.productId}><div><strong>{item.product?.name ?? 'Planer'}</strong><p>{item.quantity} szt. · zakup jednorazowy</p></div><span>{item.product ? formatCurrency(item.product.price * item.quantity) : '—'}</span><button type="button" onClick={() => removeItem(item.productId)} aria-label={`Usuń ${item.product?.name ?? 'produkt'} z koszyka`}><X size={16} /></button></div>)}</div><div className="sales-cart-total"><span>Razem</span><strong>{formatCurrency(subtotal)}</strong></div><Link className="sales-buy-button" href="/koszyk">Przejdź do koszyka <ArrowRight size={16} /></Link><p className="sales-cart-preview-note">Podgląd lokalny. Ten widok nie uruchamia płatności.</p></> : <p className="sales-cart-empty">Twój koszyk jest pusty. Możesz najpierw sprawdzić demo.</p>}
    </dialog>
  </>;
}

export function SalesPurchase({ product, isOwned, preview = false, closing = false }: { product: CartProductSnapshot | null; isOwned: boolean; preview?: boolean; closing?: boolean }) {
  const router = useRouter();
  const { items, addItem, isReady } = useCart();
  const [added, setAdded] = useState(false);
  const { analyticsEnabled, track } = useAnalytics();
  const reported = useRef(false);
  const surface = closing ? "home_finance_closing" : isOwned ? "home_finance_open" : "home_finance_demo";
  useEffect(() => {
    if (closing || preview || !analyticsEnabled || reported.current) return;
    track("cta_impression", { surface, product_id: product?.id, product_slug: "planer-finansow" });
    reported.current = true;
  }, [preview, analyticsEnabled, surface, product?.id, track]);
  if (isOwned) return <Link className="sales-buy-button" href="/narzedzia/planer-finansow" onClick={() => { if (!preview) track("cta_click", { surface, product_id: product?.id, product_slug: "planer-finansow" }); }}>Otwórz swój planer <ArrowRight size={18} /></Link>;
  const available = Boolean(product && (preview || PURCHASES_ENABLED));
  return <button className="sales-buy-button" type="button" disabled={!available || !isReady} title={!available ? PURCHASES_UNAVAILABLE_MESSAGE : undefined} onClick={() => {
    if (!product || !available) return;
    if (!preview && window.location.pathname === "/") countFunnelEvent("buy_click");
    const alreadyInCart = items.some(item => item.productId === product.id);
    if (!alreadyInCart) addItem(product);
    if (!preview && !alreadyInCart) track("add_to_cart", {
      productId: product.id, product_id: product.id, slug: product.slug,
      product_slug: product.slug, name: product.name, product_name: product.name,
      category: product.category, price: product.price, currency: "PLN", quantity: 1, surface,
    });
    setAdded(true);
    if (preview) requestMiniCartOpen();
    else router.push(withCampaignTags("/checkout"));
  }}>{!available ? "Sprzedaż chwilowo niedostępna" : added ? "W koszyku" : `${closing ? "Kup Planer Finansów" : "Kup"} — ${formatCurrency(product?.price)}`}{added ? <Check size={18} /> : <ArrowRight size={18} />}</button>;
}
