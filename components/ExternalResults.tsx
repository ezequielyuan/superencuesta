import { ExternalLink, Trophy } from "lucide-react";
import { type ExternalPoll, postLabel } from "@/lib/external";
import { fmtPct, fmtVotes } from "@/lib/format";
import { communityBars, leaderOf } from "@/lib/results";
import { pollPlate } from "@/lib/share";
import { ResultBars } from "./ResultBars";
import { ShareButton } from "./ShareCardModal";

/** Resultado final de una encuesta hecha en nuestras redes, con el link al post original. */
export function ExternalResults({ poll }: { poll: ExternalPoll }) {
  const { bars, total } = communityBars(poll, [], {});
  const winner = leaderOf(bars);
  const tie = bars.length > 1 && bars[0].pct === bars[1].pct;
  return (
    <div className="grid gap-5">
      {winner && (
        <div className="flex items-center gap-3 rounded-xl border-2 p-4" style={{ borderColor: winner.color }}>
          <Trophy size={28} className="shrink-0 text-link" aria-hidden />
          <p className="min-w-0">
            <span className="block text-sm text-mute">{tie ? "Sin ganador" : "Ganador"}</span>
            <strong className="wide text-xl font-extrabold">{winner.label} <span className="tabular-nums">{fmtPct(winner.pct)}</span></strong>
          </p>
        </div>
      )}
      <ResultBars bars={bars} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-mute">
          <strong className="text-ink">{fmtVotes(total)}</strong> · {poll.external_source}
        </p>
        <ShareButton data={pollPlate(poll, "closed", null)} className="btn btn-main" />
      </div>
      {poll.external_url && (
        <a href={poll.external_url} target="_blank" rel="noopener noreferrer" className="btn btn-alt w-full">
          <ExternalLink size={16} aria-hidden /> {postLabel(poll.external_url)}
        </a>
      )}
    </div>
  );
}
