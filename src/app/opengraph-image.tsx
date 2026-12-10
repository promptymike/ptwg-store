import { ImageResponse } from "next/og";

export const runtime = "nodejs";

export const alt = "Templify — Planer Finansów i planery online";
export const size = { width: 1200, height: 630 } as const;
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: 58,
          background:
            "linear-gradient(135deg, #1a1612 0%, #2a221b 50%, #3a2c1f 100%)",
          color: "#f5f1ea",
          fontFamily: "system-ui, -apple-system, sans-serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: 520,
            height: 520,
            right: -170,
            top: -220,
            borderRadius: 999,
            border: "1px solid rgba(226, 188, 114, 0.18)",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 999,
              background: "#e2bc72",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 26,
              fontWeight: 700,
              color: "#1a1612",
            }}
          >
            T
          </div>
          <div
            style={{
            fontSize: 36,
            fontWeight: 600,
            letterSpacing: -1,
          }}
        >
          Templify
        </div>
          <div
            style={{
              marginLeft: "auto",
              fontSize: 18,
              letterSpacing: 6,
              textTransform: "uppercase",
            color: "rgba(245, 241, 234, 0.6)",
          }}
        >
            planery online
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flex: 1,
            alignItems: "center",
            gap: 34,
            paddingTop: 28,
          }}
        >
          <div
            style={{
              width: 680,
              display: "flex",
              flexDirection: "column",
              gap: 22,
            }}
          >
            <div
              style={{
                fontSize: 17,
                letterSpacing: 4,
                textTransform: "uppercase",
                color: "#e2bc72",
                fontWeight: 600,
              }}
            >
              cyfrowe narzędzia na co dzień
            </div>
            <div
              style={{
                fontSize: 72,
                fontWeight: 600,
                lineHeight: 1.02,
                letterSpacing: -2,
                maxWidth: 680,
              }}
            >
              Zobacz, na co idą Twoje pieniądze.
            </div>
            <div
              style={{
                fontSize: 25,
                lineHeight: 1.35,
                color: "rgba(245, 241, 234, 0.76)",
                maxWidth: 620,
              }}
            >
              Planer Finansów i planery do codziennych spraw.
              Wypróbuj bezpłatne demo.
            </div>
          </div>

          <div
            style={{
              flex: 1,
              height: 340,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
            }}
          >
            <div
              style={{
                position: "absolute",
                width: 238,
                height: 300,
                right: 44,
                top: 26,
                borderRadius: 18,
                background: "#d9cbb4",
                transform: "rotate(8deg)",
                display: "flex",
              }}
            />
            <div
              style={{
                width: 238,
                height: 300,
                borderRadius: 18,
                background: "#f5f1ea",
                display: "flex",
                flexDirection: "column",
                padding: 24,
                color: "#2a221b",
                boxShadow: "0 24px 50px rgba(0,0,0,0.28)",
                transform: "rotate(-5deg)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  color: "#9b7041",
                  fontSize: 12,
                  letterSpacing: 2,
                }}
              >
                <span style={{ display: "flex" }}>PLANER</span>
                <span style={{ display: "flex" }}>2026</span>
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  marginTop: 26,
                  fontSize: 28,
                  lineHeight: 1.05,
                  fontWeight: 700,
                }}
              >
                Twój plan.
                <br />
                Twój rytm.
              </div>
              <div
                style={{
                  marginTop: 28,
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                {["priorytety", "finanse", "odpoczynek"].map((label) => (
                  <div
                    key={label}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                      fontSize: 15,
                      color: "#625344",
                    }}
                  >
                    <span
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: 5,
                        background: "#e2bc72",
                        display: "flex",
                      }}
                    />
                    <span style={{ display: "flex" }}>{label}</span>
                  </div>
                ))}
              </div>
              <div
                style={{
                  marginTop: "auto",
                  height: 6,
                  borderRadius: 99,
                  background: "#e2bc72",
                  width: 92,
                  display: "flex",
                }}
              />
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontSize: 18,
            color: "rgba(245, 241, 234, 0.7)",
          }}
        >
          <div
            style={{
            padding: "10px 20px",
            borderRadius: 999,
            border: "1px solid rgba(226, 188, 114, 0.4)",
            background: "rgba(226, 188, 114, 0.12)",
            color: "#e2bc72",
            fontWeight: 600,
          }}
        >
          templify.pl
        </div>
        <div style={{ display: "flex" }}>·</div>
        <div style={{ display: "flex" }}>praktycznie</div>
        <div style={{ display: "flex" }}>·</div>
        <div style={{ display: "flex" }}>bez zbędnej teorii</div>
        </div>
      </div>
    ),
    size,
  );
}
