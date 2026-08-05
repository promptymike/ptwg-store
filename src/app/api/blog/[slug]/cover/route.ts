import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const PUBLIC_CACHE_CONTROL =
  "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800";
const NO_STORE = { "Cache-Control": "private, no-store" };

type Props = {
  params: Promise<{ slug: string }>;
};

function unavailable(message: string, status: number) {
  return new Response(message, {
    status,
    headers: NO_STORE,
  });
}

export async function GET(_request: Request, { params }: Props) {
  const { slug } = await params;
  const admin = createSupabaseAdminClient();

  if (!admin) {
    return unavailable("Brak konfiguracji Storage.", 503);
  }

  const { data: post, error } = await admin
    .from("blog_posts")
    .select("cover_path")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) {
    return unavailable("Nie udało się pobrać okładki.", 502);
  }

  if (!post?.cover_path) {
    return unavailable("Nie znaleziono okładki.", 404);
  }

  try {
    const asset = /^https?:\/\//i.test(post.cover_path)
      ? await fetch(post.cover_path).then((response) =>
          response.ok ? response.blob() : null,
        )
      : await admin.storage
          .from("product-covers")
          .download(post.cover_path)
          .then(({ data }) => data);

    if (!asset) {
      return unavailable("Nie znaleziono okładki.", 404);
    }

    return new Response(await asset.arrayBuffer(), {
      headers: {
        "Cache-Control": PUBLIC_CACHE_CONTROL,
        "Content-Length": String(asset.size),
        "Content-Type": asset.type || "image/jpeg",
        "X-Robots-Tag": "index, follow",
      },
    });
  } catch {
    return unavailable("Nie udało się pobrać okładki.", 502);
  }
}
