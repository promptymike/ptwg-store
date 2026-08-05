import type { Metadata } from "next";
import { Geist_Mono, Hanken_Grotesk } from "next/font/google";
import { cookies } from "next/headers";
import Script from "next/script";

import { AnalyticsProvider } from "@/components/analytics/analytics-provider";
import { ErrorReporter } from "@/components/analytics/error-reporter";
import { GoogleAnalyticsTracker } from "@/components/analytics/google-analytics";
import { MetaPixel } from "@/components/analytics/meta-pixel";
import { PlausibleAnalytics } from "@/components/analytics/plausible-analytics";
import { VercelAnalytics } from "@/components/analytics/vercel-analytics";
import { CookieConsentBanner } from "@/components/compliance/cookie-consent";
import { CartProvider } from "@/components/cart/cart-provider";
import { PwaBootstrap } from "@/components/pwa/pwa-bootstrap";
import { ThemeProvider, ThemeScript } from "@/components/theme/theme-provider";
import { CursorGlow } from "@/components/ui/cursor-glow";
import { CONSENT_COOKIE_KEY } from "@/lib/consent";
import { DEFAULT_OG_IMAGE, SEO_SITE_URL } from "@/lib/seo";
import "./globals.css";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Hanken Grotesk drives the whole "Editorial Alive" voice — one confident,
// highly legible grotesque from giant display headings down to UI labels.
// Latin-ext subset so Polish diacritics (ł, ń, ż, ś, ó…) render correctly.
const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
});

const META_PIXEL_ID = "2502237873575530";

export const metadata: Metadata = {
  metadataBase: new URL(SEO_SITE_URL),
  title: {
    default: "Templify | Premium digital systems i template",
    template: "%s | Templify",
  },
  description:
    "Templify to storefront z gotowymi systemami, template i produktami cyfrowymi do planowania, sprzedaży, finansów i produktywności.",
  openGraph: {
    type: "website",
    siteName: "Templify",
    locale: "pl_PL",
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const initialHasConsent = cookieStore.has(CONSENT_COOKIE_KEY);

  return (
    <html
      lang="pl-PL"
      suppressHydrationWarning
      // globals.css sets scroll-behavior: smooth; this attribute tells the
      // router about it so route/view transitions can scroll instantly.
      data-scroll-behavior="smooth"
      className={`${geistMono.variable} ${hanken.variable} h-full`}
    >
      <head>
        <Script id="google-consent-mode" strategy="beforeInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};
            window.gtag('consent', 'default', {
              analytics_storage: 'denied',
              ad_storage: 'denied',
              ad_user_data: 'denied',
              ad_personalization: 'denied',
              wait_for_update: 500
            });
            window.gtag('js', new Date());
          `}
        </Script>
        <Script id="meta-pixel" strategy="beforeInteractive">
          {`
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('consent', 'revoke');
            fbq('set', 'autoConfig', false, '${META_PIXEL_ID}');
            fbq('init', '${META_PIXEL_ID}');
            fbq('track', 'PageView');
          `}
        </Script>
      </head>
      <body className="min-h-full overflow-x-clip bg-background text-foreground">
        <ThemeScript />
        <ThemeProvider>
          <AnalyticsProvider>
            <CartProvider>
              {children}
              <CookieConsentBanner initialHasConsent={initialHasConsent} />
              <CursorGlow />
              <PwaBootstrap />
            </CartProvider>
            <PlausibleAnalytics />
            <VercelAnalytics />
            <GoogleAnalyticsTracker />
            <MetaPixel />
            <ErrorReporter />
          </AnalyticsProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
