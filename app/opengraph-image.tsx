import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "SuperEncuesta: encuestas presidenciales Argentina 2027";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#0b1220", color: "#eef2fa", borderTop: "20px solid #ffc52e" }}>
        <div style={{ display: "flex", fontSize: 48 }}>
          Super<span style={{ color: "#ffc52e" }}>Encuesta</span>
        </div>
        <div style={{ display: "flex", fontSize: 88, lineHeight: 1.1 }}>Presidenciales 2027, provincia por provincia</div>
        <div style={{ display: "flex", fontSize: 36, color: "#9fadc8" }}>Encuestas de consultoras y votación en vivo</div>
      </div>
    ),
    size,
  );
}
