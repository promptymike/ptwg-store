import { createArticleSocialImage } from "@/lib/social-images";
import { getBlogPostBySlug } from "@/lib/supabase/blog";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const post = await getBlogPostBySlug(slug);
  if (!post) {
    return new Response("Nie znaleziono poradnika.", { status: 404 });
  }

  return createArticleSocialImage({
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    tag: post.tags[0] ?? "Praktyczny poradnik",
    readingMinutes: post.readingMinutes,
    authorName: post.authorName,
  });
}
