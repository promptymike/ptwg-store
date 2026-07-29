import type { Metadata } from "next";

export const SEO_SITE_URL = "https://templify.pl";
export const SEO_SITE_NAME = "Templify";
export const DEFAULT_OG_IMAGE = "/opengraph-image";

export function getCanonicalUrl(path: string) {
  return new URL(path, SEO_SITE_URL).toString();
}

export function safeJsonLd(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildCanonicalMetadata({
  title,
  description,
  path,
  image,
  imageAlt,
  index = true,
  follow = true,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  imageAlt?: string;
  index?: boolean;
  follow?: boolean;
}): Metadata {
  const canonical = getCanonicalUrl(path);
  const socialImage = getCanonicalUrl(image ?? DEFAULT_OG_IMAGE);

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SEO_SITE_NAME,
      locale: "pl_PL",
      type: "website",
      images: [
        {
          url: socialImage,
          width: 1200,
          height: 630,
          alt: imageAlt ?? title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [socialImage],
    },
    robots: {
      index,
      follow,
      googleBot: {
        index,
        follow,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
  };
}

export function buildNoIndexMetadata({
  title,
  description,
  path,
  follow = true,
}: {
  title: string;
  description: string;
  path: string;
  follow?: boolean;
}): Metadata {
  return buildCanonicalMetadata({
    title,
    description,
    path,
    index: false,
    follow,
  });
}
