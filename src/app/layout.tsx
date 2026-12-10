import type { Metadata } from "next";
import { Geist_Mono, Hanken_Grotesk } from "next/font/google";
import { Suspense } from "react";
import Script from "next/script";

import { AnalyticsProvider } from "@/components/analytics/analytics-provider";
import { CampaignAttributionCapture } from "@/components/analytics/campaign-attribution-capture";
import { ErrorReporter } from "@/components/analytics/error-reporter";
import { GoogleAnalyticsTracker } from "@/components/analytics/google-analytics";
import { MetaPixel } from "@/components/analytics/meta-pixel";
import { PlausibleAnalytics } from "@/components/analytics/plausible-analytics";
import { VercelAnalytics } from "@/components/analytics/vercel-analytics";
import { CookieConsentBanner } from "@/components/compliance/cookie-consent";
import { CartProvider } from "@/components/cart/cart-provider";
import { PwaBootstrap } from "@/components/pwa/pwa-bootstrap";
import { ThemeProvider, ThemeScript } from "@/components/theme/theme-provider";

import { DEFAULT_OG_IMAGE, SEO_SITE_URL } from "@/lib/seo";
import "./globals.css";
import "@/components/layout/storefront.css";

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



export const metadata: Metadata = {
  metadataBase: new URL(SEO_SITE_URL),
  title: {
    default: "Templify — planery online do codziennych spraw",
    template: "%s | Templify",
  },
  description:
    "Planery online do budżetu, organizacji dnia i pracy. Sprawdź bezpłatne demo i wybierz planer dla siebie.",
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {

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
            window.gtag('set', 'url_passthrough', true);
            window.gtag('js', new Date());
          `}
        </Script>
      </head>
      <body className="min-h-full overflow-x-clip bg-background text-foreground">
        <ThemeScript />
        <ThemeProvider>
          <AnalyticsProvider>
            <CartProvider>
              {children}
              <CookieConsentBanner />
              <Suspense fallback={null}><CampaignAttributionCapture /></Suspense>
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
