"use client";

import { ExternalLink } from "lucide-react";
import { DISTRICT_BY_ID, districtName } from "@/lib/districts";
import { fmtDate, fmtInt } from "@/lib/format";
import { officeName, type OfficeType } from "@/lib/office";
import { pollBars } from "@/lib/results";
import { SITE_URL } from "@/lib/site";
import type { Poll, ShareData } from "@/lib/types";
import { ResultBars } from "./ResultBars";
import { ShareButton } from "./ShareCardModal";

type Props = { district: string; office: OfficeType; polls: Poll[]; poll: Poll | undefined; onPoll: (id: string) => void };

/** Resultados de consultoras de un distrito para un cargo. `polls` llega ordenado de más nueva a más vieja. */
export function PollDetailPanel({ district, office, polls, poll, onPoll }: Props) {
  const role = officeName(office, district);

  if (!poll) {
    return (
      <div className="rounded-xl bg-raised p-5">
        <p className="font-semibold">Sin datos cargados</p>
        <p className="mt-1 text-sm text-mute">
          Todavía no publicamos encuestas a {role} de consultoras para {districtName(district)}. Podés mirar el voto de la comunidad o sumar el tuyo.
        </p>
      </div>
    );
  }

  const bars = pollBars(poll);
  const tech = [
    ["Consultora", poll.pollster],
    ["Fecha", fmtDate(poll.publish_date)],
    ["Casos", poll.sample_size ? fmtInt(poll.sample_size) : null],
    ...(poll.locality ? [["Localidad", poll.locality] as const] : []),
    ["Margen de error", poll.margin_of_error],
    ["Metodología", poll.methodology],
  ] as const;

  const share: ShareData = {
    kicker: `Encuesta de ${poll.pollster}`,
    title: `${role} 2027: a quién votarían`,
    segment: districtName(district),
    locality: poll.locality,
    bars,
    footnote: [
      poll.title,
      fmtDate(poll.publish_date),
      poll.sample_size && `${fmtInt(poll.sample_size)} casos`,
      poll.margin_of_error && `Margen ${poll.margin_of_error}`,
    ].filter(Boolean).join(" · "),
    fileName: `superencuesta-${office}-${district.toLowerCase()}-${poll.publish_date}`,
    text: `📊 ${role} 2027 en ${district === "NAC" ? "Argentina" : districtName(district)}: encuesta de ${poll.pollster}. Mirá todos los datos en SuperEncuesta 👇`,
    url: `${SITE_URL}${district === "NAC" ? "/" : `/provincia/${DISTRICT_BY_ID[district].slug}`}${office === "gobernador" ? "#gobernador" : ""}`,
  };

  return (
    <div className="grid gap-5">
      {polls.length > 1 && (
        <label className="grid gap-1 text-sm text-mute">
          Historial de encuestas
          <select className="field" value={poll.id} onChange={(e) => onPoll(e.target.value)}>
            {polls.map((p) => (
              <option key={p.id} value={p.id}>
                {fmtDate(p.publish_date)}, {p.pollster}{p.locality && ` (${p.locality})`}
              </option>
            ))}
          </select>
        </label>
      )}

      {poll.title && <p className="font-semibold text-link">{poll.title}</p>}
      <ResultBars bars={bars} />

      <div className="border-t border-line pt-4">
        <h3 className="font-bold">Ficha técnica</h3>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {tech.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-mute">{k}</dt>
              <dd>{v || "No informado"}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-wrap gap-2">
        <ShareButton data={share} className="btn btn-main" />
        {poll.source_url && (
          <a href={poll.source_url} target="_blank" rel="noopener noreferrer" className="btn btn-alt">
            <ExternalLink size={16} aria-hidden /> Ver fuente original
          </a>
        )}
      </div>
    </div>
  );
}
