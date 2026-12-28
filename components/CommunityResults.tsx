"use client";

import { useState } from "react";
import { districtName, VOTE_DISTRICTS } from "@/lib/districts";
import { fmtVotes } from "@/lib/format";
import { communityBars } from "@/lib/results";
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
};

/** Barras en vivo de la comunidad con filtro por provincia, y por edad si hay votos que la tengan. */
export function CommunityResults({ poll, live, district, onDistrictChange }: Props) {
  const [age, setAge] = useState("");
  const { stats, failed, refresh } = live;

  const hasAges = !!stats?.some((s) => s.age_range);
  const { bars, total } = communityBars(poll, stats ?? [], { district, age });
  const place = district === "NAC" ? null : districtName(district);
  const segment = [place, age && `${age} años`].filter(Boolean).join(", ") || "Total general";
  const share: ShareData = {
    kicker: "Resultados de la comunidad",
    title: poll.question,
    segment: place || age ? `Segmento: ${segment}` : segment,
    bars,
    footnote: `${fmtVotes(total)}. Consulta abierta, no es una muestra representativa.`,
    fileName: `superencuesta-comunidad-${[district, age].filter(Boolean).join("-").toLowerCase().replace("+", "mas")}`,
  };

  return (
    <div className="grid gap-5">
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
          Todavía no hay votos {place || age ? `en este segmento (${segment})` : "en esta encuesta. El primero puede ser el tuyo"}.
        </p>
      ) : (
        <>
          <ResultBars bars={bars} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-mute" aria-live="polite">
              <strong className="text-ink">{fmtVotes(total)}</strong> en {segment}
            </p>
            <ShareButton data={share} className="btn btn-main" />
          </div>
        </>
      )}
    </div>
  );
}
