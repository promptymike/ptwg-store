import type { MetadataRoute } from "next";

import { getPublishedBlogPosts } from "@/lib/supabase/blog";
import {
  getBundlesSnapshot,
  getLegalPagesSnapshot,
  getStoreProducts,
} from "@/lib/supabase/store";
import { getInteractivePlanner, interactivePlanners } from "@/data/interactive-planners";
import { SEO_CATEGORY_ROUTES } from "@/lib/category-routes";
import { SEO_SITE_URL } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, legalPages, blogPosts, bundles] = await Promise.all([
    getStoreProducts(),
    getLegalPagesSnapshot(),
    getPublishedBlogPosts(),
    getBundlesSnapshot(),
  ]);

  const baseUrl = SEO_SITE_URL;

  return [
    {
      url: `${baseUrl}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/produkty`,
      changeFrequency: "daily",
      priority: 0.9,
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
    ...SEO_CATEGORY_ROUTES.map((category) => ({
      url: `${baseUrl}/kategorie/${category.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.75,
    })),
    ...products.filter((product) => !getInteractivePlanner(product.slug)).map((product) => ({
      url: `${baseUrl}/produkty/${product.slug}`,
      lastModified: product.updatedAt
        ? new Date(product.updatedAt)
        : undefined,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...interactivePlanners.map((planner) => ({
      url: `${baseUrl}/planery/${planner.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.85,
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
    ...bundles.map((bundle) => ({
      url: `${baseUrl}/pakiety/${bundle.slug}`,
      lastModified: bundle.updatedAt ? new Date(bundle.updatedAt) : undefined,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...legalPages.map((page) => ({
      url: `${baseUrl}/${page.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
  ];
}
