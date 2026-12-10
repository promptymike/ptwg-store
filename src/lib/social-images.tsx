import { ImageResponse } from "next/og";

export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 } as const;

const SOCIAL_IMAGE_HEADERS = {
  "Cache-Control": "public, max-age=86400, s-maxage=31536000",
};

const PALETTES = [
  { from: "#f4d58d", to: "#bf7b3c", paper: "#fff8e8", ink: "#2b1c10" },
  { from: "#efb7c8", to: "#a94f70", paper: "#fff2f6", ink: "#32151f" },
  { from: "#b8dfc1", to: "#4d8f65", paper: "#f1fff4", ink: "#173321" },
  { from: "#b8d3ef", to: "#517ea9", paper: "#f1f7ff", ink: "#15283b" },
  { from: "#cfbfeb", to: "#7657a7", paper: "#f8f3ff", ink: "#281a3e" },
  { from: "#efc09f", to: "#b8663d", paper: "#fff5ee", ink: "#351c10" },
] as const;

function paletteFor(value: string) {
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PALETTES[hash % PALETTES.length] ?? PALETTES[0];
}

function shorten(value: string, maxLength: number) {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

function Brand({ dark = true }: { dark?: boolean }) {
  return (
    <div
      style={{
        width: 190,
        display: "flex",
        alignItems: "center",
        gap: 13,
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 999,
          background: "#e2bc72",
          color: "#1a1612",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 24,
          fontWeight: 800,
        }}
      >
        T
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: -0.8,
          color: dark ? "#f8f3e9" : "#211a14",
        }}
      >
        Templify
      </div>
    </div>
  );
}

export type ProductSocialImageInput = {
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  format: string;
  priceLabel: string;
};

export function createProductSocialImage(product: ProductSocialImageInput) {
  const palette = paletteFor(product.slug);
  const title = shorten(product.name, 74);
  const description = shorten(product.shortDescription, 170);
  const titleSize = title.length > 58 ? 53 : title.length > 38 ? 61 : 68;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background:
            "radial-gradient(circle at 88% 8%, rgba(226,188,114,.18), transparent 30%), linear-gradient(135deg,#17130f 0%,#292118 100%)",
          color: "#f8f3e9",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: 58,
          gap: 50,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: 690,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Brand />
            <div
              style={{
                display: "flex",
                padding: "9px 15px",
                borderRadius: 999,
                border: "1px solid rgba(226,188,114,.34)",
                color: "#e2bc72",
                fontSize: 14,
                letterSpacing: 2.6,
                textTransform: "uppercase",
              }}
            >
              produkt cyfrowy
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              flex: 1,
              gap: 18,
            }}
          >
            <div
              style={{
                display: "flex",
                color: "#e2bc72",
                fontSize: 17,
                fontWeight: 700,
                letterSpacing: 3.2,
                textTransform: "uppercase",
              }}
            >
              {product.category} · {product.format}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: titleSize,
                lineHeight: 1.02,
                letterSpacing: -2,
                fontWeight: 760,
              }}
            >
              {title}
            </div>
            <div
              style={{
                display: "flex",
                maxWidth: 650,
                color: "rgba(248,243,233,.72)",
                fontSize: 22,
                lineHeight: 1.35,
              }}
            >
              {description}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: 9,
                color: "#e2bc72",
              }}
            >
              <span style={{ display: "flex", fontSize: 43, fontWeight: 800 }}>
                {product.priceLabel}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                height: 30,
                width: 1,
                background: "rgba(248,243,233,.2)",
              }}
            />
            <div
              style={{
                display: "flex",
                fontSize: 17,
                color: "rgba(248,243,233,.68)",
              }}
            >
              dostęp od razu · bezterminowo
            </div>
          </div>
        </div>

        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          <div
            style={{
              position: "absolute",
              width: 310,
              height: 438,
              right: 6,
              top: 52,
              borderRadius: 24,
              background: "rgba(255,255,255,.13)",
              transform: "rotate(7deg)",
              display: "flex",
            }}
          />
          <div
            style={{
              width: 310,
              height: 438,
              borderRadius: 24,
              background: `linear-gradient(150deg, ${palette.paper} 0%, ${palette.from} 58%, ${palette.to} 100%)`,
              color: palette.ink,
              display: "flex",
              flexDirection: "column",
              padding: 30,
              transform: "rotate(-4deg)",
              boxShadow: "0 34px 70px rgba(0,0,0,.34)",
              border: "1px solid rgba(255,255,255,.45)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: 2.4,
                textTransform: "uppercase",
              }}
            >
              <span style={{ display: "flex" }}>{product.format}</span>
              <span style={{ display: "flex" }}>Templify</span>
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 72,
                fontSize: title.length > 48 ? 31 : 36,
                lineHeight: 1.06,
                letterSpacing: -1.2,
                fontWeight: 820,
              }}
            >
              {shorten(title, 58)}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 16,
                width: 74,
                height: 6,
                borderRadius: 99,
                background: palette.ink,
                opacity: 0.72,
              }}
            />
            <div
              style={{
                display: "flex",
                marginTop: "auto",
                fontSize: 14,
                fontWeight: 700,
                letterSpacing: 2,
                textTransform: "uppercase",
                opacity: 0.74,
              }}
            >
              {product.category}
            </div>
          </div>
        </div>
      </div>
    ),
    { ...SOCIAL_IMAGE_SIZE, headers: SOCIAL_IMAGE_HEADERS },
  );
}

export type ArticleSocialImageInput = {
  slug: string;
  title: string;
  excerpt: string;
  tag: string;
  readingMinutes: number;
  authorName: string | null;
};

export function createArticleSocialImage(article: ArticleSocialImageInput) {
  const palette = paletteFor(article.slug);
  const title = shorten(article.title, 102);
  const excerpt = shorten(article.excerpt, 165);
  const titleSize = title.length > 82 ? 49 : title.length > 58 ? 56 : 63;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 58,
          gap: 48,
          background:
            "radial-gradient(circle at 88% 10%, rgba(226,188,114,.2), transparent 31%), linear-gradient(135deg,#17130f,#30251b)",
          color: "#f8f3e9",
          fontFamily: "system-ui, -apple-system, sans-serif",
          overflow: "hidden",
        }}
      >
        <div style={{ width: 760, display: "flex", flexDirection: "column" }}>
          <div style={{ width: "100%", display: "flex", alignItems: "center" }}>
            <Brand />
            <div
              style={{
                marginLeft: "auto",
                display: "flex",
                padding: "9px 15px",
                borderRadius: 999,
                border: "1px solid rgba(226,188,114,.34)",
                color: "#e2bc72",
                fontSize: 14,
                letterSpacing: 2.5,
                textTransform: "uppercase",
              }}
            >
              poradnik
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flex: 1,
              justifyContent: "center",
              flexDirection: "column",
              gap: 17,
            }}
          >
            <div
              style={{
                display: "flex",
                color: "#e2bc72",
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: 3.1,
                textTransform: "uppercase",
              }}
            >
              {shorten(article.tag, 42)}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: titleSize,
                lineHeight: 1.03,
                letterSpacing: -1.8,
                fontWeight: 780,
              }}
            >
              {title}
            </div>
            <div
              style={{
                display: "flex",
                maxWidth: 720,
                color: "rgba(248,243,233,.7)",
                fontSize: 20,
                lineHeight: 1.34,
              }}
            >
              {excerpt}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              color: "rgba(248,243,233,.62)",
              fontSize: 17,
            }}
          >
            <span style={{ display: "flex" }}>
              {article.authorName ?? "Zespół Templify"}
            </span>
            <span style={{ display: "flex" }}>·</span>
            <span style={{ display: "flex" }}>{article.readingMinutes} min czytania</span>
            <span style={{ display: "flex" }}>·</span>
            <span style={{ display: "flex" }}>templify.pl/blog</span>
          </div>
        </div>

        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          <div
            style={{
              position: "absolute",
              width: 286,
              height: 390,
              right: 18,
              top: 76,
              borderRadius: 24,
              background: "rgba(255,255,255,.12)",
              transform: "rotate(7deg)",
              display: "flex",
            }}
          />
          <div
            style={{
              width: 286,
              height: 390,
              borderRadius: 24,
              background: `linear-gradient(145deg, ${palette.paper}, ${palette.from} 62%, ${palette.to})`,
              color: palette.ink,
              display: "flex",
              flexDirection: "column",
              padding: 28,
              transform: "rotate(-4deg)",
              boxShadow: "0 30px 65px rgba(0,0,0,.34)",
              border: "1px solid rgba(255,255,255,.42)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 2.2,
                textTransform: "uppercase",
              }}
            >
              <span style={{ display: "flex" }}>Templify</span>
              <span style={{ display: "flex" }}>Blog</span>
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 64,
                fontSize: 34,
                lineHeight: 1.04,
                letterSpacing: -1,
                fontWeight: 820,
              }}
            >
              Konkretnie. Spokojnie. Do zastosowania.
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                marginTop: 28,
              }}
            >
              {[100, 82, 92].map((width) => (
                <div
                  key={width}
                  style={{
                    display: "flex",
                    width: `${width}%`,
                    height: 5,
                    borderRadius: 99,
                    background: palette.ink,
                    opacity: 0.25,
                  }}
                />
              ))}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: "auto",
                width: 76,
                height: 6,
                borderRadius: 99,
                background: palette.ink,
                opacity: 0.72,
              }}
            />
          </div>
        </div>
      </div>
    ),
    { ...SOCIAL_IMAGE_SIZE, headers: SOCIAL_IMAGE_HEADERS },
  );
}

export type BundleSocialImageInput = {
  slug: string;
  name: string;
  description: string;
  products: Array<{ name: string; category: string }>;
  priceLabel: string;
  savingLabel: string | null;
};

export function createBundleSocialImage(bundle: BundleSocialImageInput) {
  const title = shorten(bundle.name, 72);
  const description = shorten(bundle.description, 170);
  const visibleProducts = bundle.products.slice(0, 3);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 58,
          gap: 42,
          background:
            "radial-gradient(circle at 86% 12%, rgba(226,188,114,.2), transparent 31%), linear-gradient(135deg,#17130f,#30251b)",
          color: "#f8f3e9",
          fontFamily: "system-ui, -apple-system, sans-serif",
          overflow: "hidden",
        }}
      >
        <div style={{ width: 675, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <Brand />
            <div
              style={{
                display: "flex",
                border: "1px solid rgba(226,188,114,.36)",
                borderRadius: 999,
                padding: "9px 16px",
                color: "#e2bc72",
                fontSize: 14,
                letterSpacing: 2.5,
                textTransform: "uppercase",
              }}
            >
              gotowy pakiet
            </div>
          </div>
          <div
            style={{
              display: "flex",
              flex: 1,
              justifyContent: "center",
              flexDirection: "column",
              gap: 18,
            }}
          >
            <div
              style={{
                display: "flex",
                color: "#e2bc72",
                fontSize: 17,
                fontWeight: 700,
                letterSpacing: 3.2,
                textTransform: "uppercase",
              }}
            >
              {bundle.products.length} produkty · jeden konkretny cel
            </div>
            <div
              style={{
                display: "flex",
                fontSize: title.length > 46 ? 57 : 66,
                lineHeight: 1.02,
                letterSpacing: -2,
                fontWeight: 780,
              }}
            >
              {title}
            </div>
            <div
              style={{
                display: "flex",
                maxWidth: 630,
                color: "rgba(248,243,233,.72)",
                fontSize: 22,
                lineHeight: 1.35,
              }}
            >
              {description}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ display: "flex", color: "#e2bc72", fontSize: 43, fontWeight: 820 }}>
              {bundle.priceLabel}
            </div>
            {bundle.savingLabel ? (
              <div
                style={{
                  display: "flex",
                  padding: "8px 14px",
                  borderRadius: 999,
                  background: "rgba(226,188,114,.14)",
                  color: "#e2bc72",
                  fontSize: 16,
                }}
              >
                oszczędzasz {bundle.savingLabel}
              </div>
            ) : null}
          </div>
        </div>

        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          {visibleProducts.map((product, index) => {
            const palette = paletteFor(`${bundle.slug}-${product.name}`);
            return (
              <div
                key={product.name}
                style={{
                  position: "absolute",
                  width: 285,
                  height: 390,
                  right: 32 + index * 48,
                  top: 72 - index * 18,
                  borderRadius: 22,
                  background: `linear-gradient(150deg, ${palette.paper}, ${palette.from} 62%, ${palette.to})`,
                  color: palette.ink,
                  padding: 26,
                  display: "flex",
                  flexDirection: "column",
                  transform: `rotate(${8 - index * 6}deg)`,
                  boxShadow: "0 28px 60px rgba(0,0,0,.3)",
                  border: "1px solid rgba(255,255,255,.42)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: 2,
                    textTransform: "uppercase",
                  }}
                >
                  Templify
                </div>
                <div
                  style={{
                    display: "flex",
                    marginTop: 86,
                    fontSize: 28,
                    lineHeight: 1.05,
                    fontWeight: 820,
                    letterSpacing: -1,
                  }}
                >
                  {shorten(product.name, 54)}
                </div>
                <div
                  style={{
                    display: "flex",
                    marginTop: "auto",
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: 1.7,
                    textTransform: "uppercase",
                    opacity: 0.72,
                  }}
                >
                  {shorten(product.category, 32)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    ),
    { ...SOCIAL_IMAGE_SIZE, headers: SOCIAL_IMAGE_HEADERS },
  );
}

type CollectionSocialImageInput = {
  kind: string;
  eyebrow: string;
  title: string;
  description: string;
};

export function createCollectionSocialImage(input: CollectionSocialImageInput) {
  const palette = paletteFor(input.kind);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 64,
          gap: 50,
          background:
            "radial-gradient(circle at 88% 10%, rgba(226,188,114,.2), transparent 30%), linear-gradient(135deg,#17130f,#30251b)",
          color: "#f8f3e9",
          fontFamily: "system-ui, -apple-system, sans-serif",
          overflow: "hidden",
        }}
      >
        <div style={{ width: 715, display: "flex", flexDirection: "column" }}>
          <Brand />
          <div
            style={{
              display: "flex",
              flex: 1,
              justifyContent: "center",
              flexDirection: "column",
              gap: 20,
            }}
          >
            <div
              style={{
                display: "flex",
                color: "#e2bc72",
                fontSize: 17,
                fontWeight: 700,
                letterSpacing: 3.5,
                textTransform: "uppercase",
              }}
            >
              {input.eyebrow}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 68,
                lineHeight: 1.02,
                letterSpacing: -2,
                fontWeight: 780,
              }}
            >
              {input.title}
            </div>
            <div
              style={{
                display: "flex",
                maxWidth: 660,
                fontSize: 23,
                lineHeight: 1.38,
                color: "rgba(248,243,233,.72)",
              }}
            >
              {input.description}
            </div>
          </div>
          <div style={{ display: "flex", color: "rgba(248,243,233,.6)", fontSize: 18 }}>
            templify.pl · praktyczne materiały na co dzień
          </div>
        </div>

        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              style={{
                position: "absolute",
                width: 275,
                height: 350,
                right: 32 + index * 30,
                top: 78 - index * 22,
                borderRadius: 24,
                background:
                  index === 2
                    ? `linear-gradient(145deg, ${palette.paper}, ${palette.from} 64%, ${palette.to})`
                    : index === 1
                      ? "#d8cab7"
                      : "#77624d",
                color: palette.ink,
                display: "flex",
                flexDirection: "column",
                padding: 28,
                transform: `rotate(${7 - index * 5}deg)`,
                boxShadow: "0 28px 60px rgba(0,0,0,.3)",
                border: "1px solid rgba(255,255,255,.35)",
              }}
            >
              {index === 2 ? (
                <>
                  <div
                    style={{
                      display: "flex",
                      fontSize: 12,
                      fontWeight: 800,
                      letterSpacing: 2.4,
                      textTransform: "uppercase",
                    }}
                  >
                    Templify
                  </div>
                  <div
                    style={{
                      display: "flex",
                      marginTop: 58,
                      fontSize: 36,
                      lineHeight: 1.04,
                      fontWeight: 820,
                      letterSpacing: -1,
                    }}
                  >
                    Wiedza, która przechodzi w działanie.
                  </div>
                  <div
                    style={{
                      display: "flex",
                      marginTop: "auto",
                      height: 6,
                      width: 84,
                      borderRadius: 99,
                      background: palette.ink,
                      opacity: 0.7,
                    }}
                  />
                </>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...SOCIAL_IMAGE_SIZE, headers: SOCIAL_IMAGE_HEADERS },
  );
}
