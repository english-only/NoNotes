import { ImageResponse } from "next/og";

/**
 * Default 1200×630 Open Graph / Twitter card. Palette matches the Deep Indigo
 * tokens in app/globals.css; text is rendered as HTML by Satori, not an image
 * model (SPEC §18.7, §19.5).
 */
export const alt =
  "Manan — Learn. Reflect. Master. Notes, cards, timed papers and marking feedback for the HSC, hosted in Sydney.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PAPER = "#FAF7F0";
const SURFACE = "#FFFDF8";
const INK = "#191827";
const INK_SOFT = "#3B394D";
const INDIGO = "#1F1D52";
const ACCENT_SOFT = "#E7E4F5";
const COPPER = "#96572C";
const BORDER = "#E4DBCB";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: PAPER,
          padding: "64px 72px",
          color: INK,
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 14,
                height: 14,
                borderRadius: 999,
                background: COPPER,
              }}
            />
            <div
              style={{
                fontSize: 30,
                fontWeight: 700,
                letterSpacing: -0.5,
                color: INDIGO,
              }}
            >
              Manan
            </div>
          </div>
          <div
            style={{
              fontSize: 20,
              letterSpacing: 3,
              textTransform: "uppercase",
              color: COPPER,
            }}
          >
            HSC study workspace
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              fontSize: 88,
              fontWeight: 700,
              letterSpacing: -4,
              lineHeight: 1.02,
              color: INK,
            }}
          >
            Learn. Reflect. Master.
          </div>
          <div
            style={{
              fontSize: 30,
              lineHeight: 1.35,
              color: INK_SOFT,
              maxWidth: 900,
            }}
          >
            Notes, cards, timed papers and marking feedback for the HSC —
            hosted, not on-device.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: 12,
              border: `1.5px solid ${BORDER}`,
              background: SURFACE,
              padding: "14px 20px",
              fontSize: 22,
              color: INDIGO,
              fontWeight: 600,
            }}
          >
            Free plan · A$0
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: 12,
              background: ACCENT_SOFT,
              padding: "14px 20px",
              fontSize: 22,
              color: INDIGO,
              fontWeight: 600,
            }}
          >
            Pro · A$20/month
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: 12,
              border: `1.5px solid ${BORDER}`,
              padding: "14px 20px",
              fontSize: 22,
              color: INK_SOFT,
              marginLeft: "auto",
            }}
          >
            Hosted in Sydney
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
