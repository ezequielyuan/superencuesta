import { districtName, PROVINCES } from "@/lib/districts";
import { fmtDate, fmtPct } from "@/lib/format";
import { leaderOf, pollBars } from "@/lib/results";
import type { Poll } from "@/lib/types";

/** Resumen nacional de gobernaciones: quién lidera la encuesta más reciente de cada provincia medida. */
export function GovernorSummary({ byDistrict, onSelect }: { byDistrict: Record<string, Poll[]>; onSelect: (id: string) => void }) {
  const measured = PROVINCES.flatMap(({ id }) => (byDistrict[id]?.length ? [{ id, poll: byDistrict[id][0], leader: leaderOf(pollBars(byDistrict[id][0])) }] : []));
  if (!measured.length) {
    return (
      <div className="rounded-xl bg-raised p-5">
        <p className="font-semibold">Sin datos cargados</p>
        <p className="mt-1 text-sm text-mute">Todavía no publicamos encuestas a gobernador. Apenas haya una, su provincia se pinta en el mapa.</p>
      </div>
    );
  }
  return (
    <>
      <p className="text-sm text-mute">{measured.length} de {PROVINCES.length} distritos tienen encuesta a gobernador o jefe de gobierno. Se muestra quién lidera la más reciente.</p>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {measured.map(({ id, poll, leader }) => (
          <li key={id}>
            <button type="button" onClick={() => onSelect(id)} className="flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 text-left hover:bg-raised">
              <span>
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  {districtName(id)}
                  {poll.locality && <span className="tag border border-line bg-raised text-mute">{poll.locality}</span>}
                </span>
                <span className="block text-sm text-mute">{poll.pollster}, {fmtDate(poll.publish_date)}</span>
              </span>
              {leader && (
                <span className="flex items-center gap-2 text-sm">
                  <span className="size-3 rounded-sm" style={{ backgroundColor: leader.color }} />
                  {leader.label} <strong className="tabular-nums">{fmtPct(leader.pct)}</strong>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
