import "server-only";

import { unstable_cache } from "next/cache";

import {
  createSupabaseAdminClient,
  createSupabasePublicClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import { createProductCoverSignedUrl } from "@/lib/supabase/storage";
import type { Tables } from "@/types/database.types";

export type BlogPostStatus = "draft" | "published" | "archived";

export type BlogPostSummary = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverImageUrl: string | null;
  publishedAt: string | null;
  modifiedAt: string | null;
  readingMinutes: number;
  tags: string[];
  status: BlogPostStatus;
};

export type BlogPostDetail = BlogPostSummary & {
  body: string;
  authorName: string | null;
  relatedProductIds: string[];
};

type BlogRow = Tables<"blog_posts"> & {
  profiles?: { full_name: string | null } | null;
};

function getPublicBlogCoverUrl(
  row: Pick<BlogRow, "slug" | "cover_path" | "updated_at">,
) {
  if (!row.cover_path) {
    return null;
  }

  // Public blog artwork is served through our own stable URL so Vercel can
  // cache it once instead of generating a fresh Supabase signed URL (and a
  // fresh Storage CDN cache key) for every page render.
  const version = row.updated_at ?? row.cover_path;
  return `/api/blog/${encodeURIComponent(row.slug)}/cover?v=${encodeURIComponent(version)}`;
}

function mapBlogDetail(
  row: BlogRow,
  coverImageUrl: string | null,
): BlogPostDetail {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    coverImageUrl: coverImageUrl ?? null,
    publishedAt: row.published_at,
    modifiedAt: row.updated_at,
    readingMinutes: row.reading_minutes,
    tags: row.tags,
    status: row.status as BlogPostStatus,
    body: row.body,
    authorName: row.profiles?.full_name ?? null,
    relatedProductIds: row.related_product_ids,
  };
}

function withPublicCover(row: BlogRow): BlogPostDetail {
  return mapBlogDetail(row, getPublicBlogCoverUrl(row));
}

async function withAdminCover(row: BlogRow): Promise<BlogPostDetail> {
  const coverImageUrl = row.cover_path
    ? await createProductCoverSignedUrl(row.cover_path, 3600)
    : null;
  return mapBlogDetail(row, coverImageUrl);
}

/**
 * Cheap count query used by the shared layout to decide whether to render
 * blog links in the header/footer. Until we actually have published posts,
 * showing /blog in the nav drops visitors into an empty index — better to
 * hide the entrance entirely.
 */
const getCachedPublishedBlogPostCount = unstable_cache(async (): Promise<number> => {
  const supabase = createSupabasePublicClient();
  if (!supabase) return 0;
  const { count, error } = await supabase
    .from("blog_posts")
    .select("id", { count: "exact", head: true })
    .eq("status", "published");
  if (error) return 0;
  return count ?? 0;
}, ["published-blog-post-count-v2"], {
  revalidate: 60,
  tags: ["published-blog-posts"],
});

export async function getPublishedBlogPostCount(): Promise<number> {
  return getCachedPublishedBlogPostCount();
}

export async function getPublishedBlogPosts(): Promise<BlogPostSummary[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("blog_posts")
    .select(
      "id, slug, title, excerpt, cover_path, published_at, updated_at, reading_minutes, tags, status",
    )
    .eq("status", "published")
    .order("published_at", { ascending: false });
  if (error || !data) return [];

  const rows = data as Array<Pick<Tables<"blog_posts">,
    "id" | "slug" | "title" | "excerpt" | "cover_path" | "published_at" | "updated_at" | "reading_minutes" | "tags" | "status"
  >>;

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    coverImageUrl: getPublicBlogCoverUrl(row),
    publishedAt: row.published_at,
    modifiedAt: row.updated_at,
    readingMinutes: row.reading_minutes,
    tags: row.tags,
    status: row.status as BlogPostStatus,
  }));
}

export async function getBlogPostBySlug(slug: string): Promise<BlogPostDetail | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*, profiles(full_name)")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error || !data) return null;
  return withPublicCover(data as BlogRow);
}

export async function getAdminBlogPosts(): Promise<BlogPostSummary[]> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("blog_posts")
    .select(
      "id, slug, title, excerpt, cover_path, published_at, updated_at, reading_minutes, tags, status",
    )
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    coverImageUrl: null,
    publishedAt: row.published_at,
    modifiedAt: row.updated_at,
    readingMinutes: row.reading_minutes,
    tags: row.tags,
    status: row.status as BlogPostStatus,
  }));
}

export async function getAdminBlogPostBySlug(
  slug: string,
): Promise<BlogPostDetail | null> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*, profiles(full_name)")
    .eq("slug", slug)
    .maybeSingle();
  if (error || !data) return null;
  return withAdminCover(data as BlogRow);
}

export async function getAllBlogSlugs(): Promise<string[]> {
  // Uses the admin client because generateStaticParams runs at build
  // time without a request — server client would crash trying to read
  // cookies(). Public-only data either way.
  const supabase = createSupabaseAdminClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("blog_posts")
    .select("slug")
    .eq("status", "published");
  return (data ?? []).map((row) => row.slug);
}
