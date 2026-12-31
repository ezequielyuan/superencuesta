import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "SuperEncuesta: encuestas presidenciales Argentina 2027";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#070B14", color: "#FFFFFF", borderTop: "20px solid #FACC15" }}>
        <div style={{ display: "flex", fontSize: 48 }}>
          Super<span style={{ color: "#FACC15" }}>Encuesta</span>
        </div>
        <div style={{ display: "flex", fontSize: 88, lineHeight: 1.1 }}>Presidenciales 2027, provincia por provincia</div>
        <div style={{ display: "flex", fontSize: 36, color: "#E2E8F0" }}>Encuestas de consultoras y votación en vivo</div>
      </div>
    ),
    size,
  );
}
