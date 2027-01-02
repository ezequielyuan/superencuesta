"use client";

import { Info, Trophy } from "lucide-react";
import { useState } from "react";
import { districtName, VOTE_DISTRICTS } from "@/lib/districts";
import { fmtPct, fmtVotes } from "@/lib/format";
import { communityBars, leaderOf } from "@/lib/results";
import { shareText } from "@/lib/share";
import { SITE_URL } from "@/lib/site";
import { AGE_RANGES, type CommunityPoll, type ShareData } from "@/lib/types";
import { ResultBars } from "./ResultBars";
import { ShareButton } from "./ShareCardModal";
import type { LiveStats } from "./useCommunityStats";

type Props = {
  poll: CommunityPoll;
  live: LiveStats;
  /** "NAC" = todas las provincias */
  district: string;
  onDistrictChange: (id: string) => void;
  /** Urnas cerradas: destaca al ganador y la placa sale como resultado final. */
  final?: boolean;
  /** Texto del botón de la placa. */
  plateLabel?: string;
};

/** Barras en vivo de la comunidad con filtro por provincia, y por edad si hay votos que la tengan. */
export function CommunityResults({ poll, live, district, onDistrictChange, final, plateLabel = final ? "Descargar Placa de Resultado Final" : undefined }: Props) {
  const [age, setAge] = useState("");
  const { stats, failed, refresh } = live;

  const hasAges = !!stats?.some((s) => s.age_range);
  // Una provincia sin votos propios muestra el resultado general, con la aclaración.
  const general = district !== "NAC" && !!stats?.length && communityBars(poll, stats, { district }).total === 0;
  const scope = general ? "NAC" : district;
  const { bars, total } = communityBars(poll, stats ?? [], { district: scope, age });
  const place = scope === "NAC" ? null : districtName(scope);
  const segment = [place, age && `${age} años`].filter(Boolean).join(", ") || "Total general";
  const share: ShareData = {
    kicker: final ? "Resultado final · Votación de la comunidad" : "Resultados de la comunidad",
    title: poll.question,
    segment: place || age ? `Segmento: ${segment}` : segment,
    bars,
    footnote: `${fmtVotes(total)}. Consulta abierta, no es una muestra representativa.`,
    fileName: `superencuesta-${final ? "resultado-final" : "comunidad"}-${[scope, age].filter(Boolean).join("-").toLowerCase().replace("+", "mas")}`,
    text: final ? shareText(poll, "closed") : `📊 Así va la votación en SuperEncuesta: ${poll.question} 👇`,
    url: `${SITE_URL}/encuestas/${poll.slug}`,
  };

  const totals = final ? communityBars(poll, stats ?? [], { district: scope }).bars : [];
  const winner = leaderOf(totals);
  const tie = totals.length > 1 && totals[0].pct === totals[1].pct;

  return (
    <div className="grid gap-5">
      {general && (
        <p role="status" className="flex items-start gap-2 rounded-xl bg-raised p-3 text-sm">
          <Info size={18} className="shrink-0 text-link" aria-hidden />
          <span><strong>Sin votos propios en {district === "EXT" ? "esta ubicación" : "esta provincia"}{!final && " aún"}.</strong> Este es el resultado general.</span>
        </p>
      )}
      {winner && (
        <div className="flex items-center gap-3 rounded-xl border-2 p-4" style={{ borderColor: winner.color }}>
          <Trophy size={28} className="shrink-0 text-link" aria-hidden />
          <p className="min-w-0">
            <span className="block text-sm text-mute">{tie ? "Sin ganador" : "Ganador"}{place && ` en ${place}`}</span>
            <strong className="wide text-xl font-extrabold">{winner.label} <span className="tabular-nums">{fmtPct(winner.pct)}</span></strong>
          </p>
        </div>
      )}
      <div className="grid gap-3">
        <label className="grid gap-1 text-sm text-mute">
          Provincia
          <select className="field" value={district} onChange={(e) => onDistrictChange(e.target.value)}>
            <option value="NAC">Todas las ubicaciones</option>
            {VOTE_DISTRICTS.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </label>
        {hasAges && <fieldset>
          <legend className="mb-1 text-sm text-mute">Edad</legend>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {["", ...AGE_RANGES].map((a) => (
              <button key={a} type="button" aria-pressed={age === a} onClick={() => setAge(a)} className={`btn px-1 ${age === a ? "btn-main" : "btn-alt"}`}>
                {a || "Todas"}
              </button>
            ))}
          </div>
        </fieldset>}
      </div>

      {stats === null ? (
        failed ? (
          <div className="rounded-xl bg-raised p-5 text-sm">
            <p>No pudimos cargar los resultados.</p>
            <button type="button" className="btn btn-alt mt-3" onClick={refresh}>Reintentar</button>
          </div>
        ) : (
          <p className="rounded-xl bg-raised p-5 text-sm text-mute">Cargando votos…</p>
        )
      ) : total === 0 ? (
        <p className="rounded-xl bg-raised p-5 text-sm text-mute">
          {final ? "No hubo votos" : "Todavía no hay votos"} {place || age ? `en este segmento (${segment})` : final ? "en esta encuesta" : "en esta encuesta. El primero puede ser el tuyo"}.
        </p>
      ) : (
        <>
          <ResultBars bars={bars} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-mute" aria-live="polite">
              <strong className="text-ink">{fmtVotes(total)}</strong> {final && (total === 1 ? "emitido " : "emitidos ")}en {segment}
            </p>
            <ShareButton data={share} className="btn btn-main" label={plateLabel} />
          </div>
        </>
      )}
    </div>
  );
}
