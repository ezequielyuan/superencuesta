import { Info } from "lucide-react";
import { isExternal, surveyName } from "@/lib/external";
import { fmtDayTime, fmtWhen, pollPhase } from "@/lib/poll-schedule";
import type { CommunityPoll } from "@/lib/types";
import { StatusBadge } from "./CommunityPollCard";
import { CommunityResults } from "./CommunityResults";
import { ExternalResults } from "./ExternalResults";
import type { LiveStats } from "./useCommunityStats";

type Props = {
  /** Las que se pueden elegir, con la predeterminada primero. */
  polls: CommunityPoll[];
  poll: CommunityPoll;
  now: number;
  live: LiveStats;
  district: string;
  onPoll: (id: string) => void;
  onDistrictChange: (id: string) => void;
};

const tagOf = (p: CommunityPoll) => (isExternal(p) ? surveyName(p) : p.badge_label || "Comunidad");

/** Panel del mapa para el voto de la comunidad: urnas abiertas, urnas cerradas y sondeos de redes. */
export function CommunityPanel({ polls, poll, now, live, district, onPoll, onDistrictChange }: Props) {
  const phase = pollPhase(poll, now);
  return (
    <div className="grid min-w-0 gap-5">
      {polls.length > 1 && (
        <div role="group" aria-label="Elegir encuesta" className="-mx-1 flex gap-2 overflow-x-auto p-1 [scrollbar-width:thin]">
          {polls.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === poll.id}
              onClick={() => onPoll(p.id)}
              className={`min-h-11 min-w-38 flex-1 rounded-xl border-2 px-3 py-2 text-left transition-colors ${p.id === poll.id ? "border-accent bg-raised" : "border-line hover:border-mute"}`}
            >
              <span className="block truncate text-xs font-bold uppercase text-link">{tagOf(p)}</span>
              <span className="mt-0.5 line-clamp-2 text-sm font-medium leading-snug">{p.question}</span>
            </button>
          ))}
        </div>
      )}

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="tag bg-accent uppercase text-[#1b1400]">{tagOf(poll)}</span>
          <StatusBadge phase={phase} text={isExternal(poll) ? "Encuesta cerrada · Resultado final" : undefined} />
        </div>
        <h3 className="wide mt-2 text-lg font-bold">{poll.question}</h3>
        {poll.ends_at && <p className="mt-1 text-sm text-mute">{phase === "closed" ? `Cerró el ${fmtDayTime(poll.ends_at)}` : `Cierra ${fmtWhen(poll.ends_at, now)}`}</p>}
      </div>

      {isExternal(poll) ? (
        <>
          <p className="flex items-start gap-2 rounded-xl bg-raised p-3 text-sm">
            <Info size={18} className="shrink-0 text-link" aria-hidden />
            <span><strong>Resultado general · {surveyName(poll)}.</strong> No tiene desglose por provincia.</span>
          </p>
          <ExternalResults poll={poll} />
        </>
      ) : (
        // `key`: el filtro por edad no pasa de una encuesta a otra
        <CommunityResults key={poll.id} poll={poll} live={live} district={district} onDistrictChange={onDistrictChange} final={phase === "closed"} plateLabel="Crear placa" />
      )}
    </div>
  );
}
