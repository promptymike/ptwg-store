import { ImageResponse } from "next/og";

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
  const title = post?.title ?? "Praktyczny poradnik Templify";
  const tag = post?.tags[0] ?? "Praktyczny poradnik";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background:
            "radial-gradient(circle at 85% 10%, rgba(226,188,114,.3), transparent 34%), linear-gradient(135deg, #181410 0%, #30261d 62%, #6f4a2c 100%)",
          color: "#f8f3e9",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 50,
                height: 50,
                borderRadius: 999,
                background: "#d39a59",
                color: "#19140f",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 27,
                fontWeight: 800,
              }}
            >
              T
            </div>
            <div style={{ display: "flex", fontSize: 28, fontWeight: 700 }}>
              Templify
            </div>
          </div>
          <div
            style={{
              display: "flex",
              padding: "10px 18px",
              border: "1px solid rgba(248,243,233,.22)",
              borderRadius: 999,
              fontSize: 17,
              textTransform: "uppercase",
              letterSpacing: 3,
              color: "rgba(248,243,233,.72)",
            }}
          >
            {tag}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              display: "flex",
              maxWidth: 1030,
              fontSize: title.length > 78 ? 54 : 64,
              lineHeight: 1.06,
              letterSpacing: -1.8,
              fontWeight: 760,
            }}
          >
            {title}
          </div>
          <div
            style={{
              display: "flex",
              width: 90,
              height: 5,
              borderRadius: 5,
              background: "#d39a59",
            }}
          />
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            color: "rgba(248,243,233,.68)",
            fontSize: 21,
          }}
        >
          <div style={{ display: "flex" }}>Konkretnie, spokojnie, do zastosowania</div>
          <div style={{ display: "flex" }}>templify.pl/blog</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=31536000",
      },
    },
  );
}
