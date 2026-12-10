import type { MetadataRoute } from "next";

import { getPublishedBlogPosts } from "@/lib/supabase/blog";
import {
  getLegalPagesSnapshot,
  getStoreProducts,
} from "@/lib/supabase/store";
import { SEO_SITE_URL } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, legalPages, blogPosts] = await Promise.all([
    getStoreProducts(),
    getLegalPagesSnapshot(),
    getPublishedBlogPosts(),
  ]);

  const baseUrl = SEO_SITE_URL;

  return [
    {
      url: `${baseUrl}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/planery`,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/blog`,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/dla-biznesu`,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/pomoc`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/kontakt`,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/partner`,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/podarunek`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    ...products.map((product) => ({
      url: `${baseUrl}/planery/${product.slug}`,
      lastModified: product.updatedAt
        ? new Date(product.updatedAt)
        : undefined,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...blogPosts.map((post) => ({
      url: `${baseUrl}/blog/${post.slug}`,
      lastModified: post.modifiedAt
        ? new Date(post.modifiedAt)
        : post.publishedAt
          ? new Date(post.publishedAt)
          : undefined,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...legalPages.map((page) => ({
      url: `${baseUrl}/${page.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
  ];
}
