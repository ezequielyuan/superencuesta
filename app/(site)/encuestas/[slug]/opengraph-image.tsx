import { ImageResponse } from "next/og";
import { getCommunityFeed } from "@/lib/data";
import { isExternal } from "@/lib/external";
import { fmtVotes } from "@/lib/format";
import { fmtWindow } from "@/lib/poll-schedule";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Votación de la comunidad en SuperEncuesta";

/** Vista previa del link en WhatsApp, X y YouTube. */
export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const poll = (await getCommunityFeed()).polls.find((p) => p.slug === slug);
  const question = poll?.question ?? "Votación de la comunidad";
  const schedule = poll && fmtWindow(poll);
  const external = poll && isExternal(poll) ? poll : null;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "60px 80px", background: "#070B14", color: "#FFFFFF", borderTop: "20px solid #FACC15" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 40 }}>
          <div style={{ display: "flex" }}>Super<span style={{ color: "#FACC15" }}>Encuesta</span></div>
          {poll?.badge_label ? (
            <div style={{ display: "flex", background: "#FACC15", color: "#0B1120", borderRadius: 12, padding: "8px 22px", fontSize: 30 }}>{poll.badge_label.toUpperCase()}</div>
          ) : null}
        </div>
        <div style={{ display: "flex", fontSize: question.length > 110 ? 50 : question.length > 60 ? 64 : 80, lineHeight: 1.12 }}>{question}</div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 34, color: "#E2E8F0" }}>
          <span>{external ? `Resultado final · ${fmtVotes(external.external_total_votes)}` : schedule ? `Urnas: ${schedule}` : "Votación abierta"}</span>
          <span style={{ color: "#FACC15" }}>{external ? "Mirá el resultado" : "Votá en SuperEncuesta"}</span>
        </div>
      </div>
    ),
    size,
  );
}
