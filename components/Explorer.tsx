"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { DISTRICT_BY_ID, districtName, PROVINCES } from "@/lib/districts";
import { officeName, type OfficeType } from "@/lib/office";
import { isExternal } from "@/lib/external";
import { pollPhase, pollsWithResults } from "@/lib/poll-schedule";
import { communityLeaders, leaderOf, pollBars, type Leader } from "@/lib/results";
import type { CommunityPoll, Poll } from "@/lib/types";
import { ArgentinaMap, GENERAL_OPACITY } from "./ArgentinaMap";
import { CommunityPanel } from "./CommunityPanel";
import { CommunityPollGrid } from "./CommunityPollCard";
import { GovernorSummary } from "./GovernorSummary";
import { PollDetailPanel } from "./PollDetailPanel";
import { useCommunityStats } from "./useCommunityStats";
import { useNow } from "./useNow";

type Mode = "consultoras" | "comunidad";
/** `community` son las que se pueden ver en el mapa. `cards` son las tarjetas de abajo. */
type Props = { polls: Poll[]; community: CommunityPoll[]; cards: CommunityPoll[]; at: number; initialDistrict?: string; aside?: ReactNode };

const OFFICES = [["presidente", "Presidenciales 2027"], ["gobernador", "Gobernador 2027"]] as const;

/** Un link terminado en #gobernador abre directamente esa pestaña. */
const onHash = (notify: () => void) => {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
};
const officeFromHash = (): OfficeType => (location.hash === "#gobernador" ? "gobernador" : "presidente");

/** Mapa + panel + votación: todo cambia en el cliente, sin recargar la página. */
export function Explorer({ polls, community, cards, at, initialDistrict = "NAC", aside }: Props) {
  const [mode, setMode] = useState<Mode>("consultoras");
  const [district, setDistrict] = useState(initialDistrict);
  const linked = useSyncExternalStore<OfficeType>(onHash, officeFromHash, () => "presidente");
  const [chosen, setOffice] = useState<OfficeType | null>(null);
  const office = chosen ?? linked;
  const [pollId, setPollId] = useState<string>();
  const now = useNow(at);
  const [communityId, setCommunityId] = useState<string>();
  const options = pollsWithResults(community, now);
  const shown = options.find((p) => p.id === communityId) ?? options[0];
  const live = useCommunityStats(shown && !isExternal(shown) ? shown.id : undefined, shown && pollPhase(shown, now));

  const byDistrict = useMemo(() => {
    const m: Record<string, Poll[]> = {};
    for (const p of polls) if (p.office_type === office) (m[p.district_id] ??= []).push(p);
    return m;
  }, [polls, office]);

  const leaders = useMemo(() => {
    if (mode === "comunidad") return shown ? communityLeaders(shown, live.stats ?? [], PROVINCES.map((p) => p.id)) : {};
    const out: Record<string, Leader | null> = {};
    for (const p of PROVINCES) {
      const latest = byDistrict[p.id]?.[0];
      out[p.id] = latest ? leaderOf(pollBars(latest)) : null;
    }
    return out;
  }, [mode, byDistrict, shown, live.stats]);

  const legend = [...new Map(Object.values(leaders).flatMap((l) => (l && !l.general ? [[l.label, l.color] as const] : [])))];
  const general = Object.values(leaders).find((l) => l?.general);
  const empty = PROVINCES.some((p) => !leaders[p.id]);
  const governors = mode === "consultoras" && office === "gobernador";
  const list = byDistrict[district] ?? [];
  const poll = list.find((p) => p.id === pollId) ?? list[0];
  const slug = PROVINCES.some((p) => p.id === district) ? DISTRICT_BY_ID[district].slug : null;

  return (
    <>
      <section id="mapa" aria-label="Mapa de encuestas 2027" className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10">
        <div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-raised p-1" role="group" aria-label="Qué mostrar en el mapa">
            {([["consultoras", "Encuestas de Consultoras"], ["comunidad", "Voto de la Comunidad"]] as const).map(([k, text]) => (
              <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)} className={`btn px-2 leading-tight ${mode === k ? "btn-main" : "text-mute hover:text-ink"}`}>
                {text}
              </button>
            ))}
          </div>
          {mode === "consultoras" && (
            <div className="mt-3 grid grid-cols-2 border-b border-line" role="group" aria-label="Cargo">
              {OFFICES.map(([k, text]) => (
                <button key={k} type="button" aria-pressed={office === k} onClick={() => setOffice(k)} className={`-mb-px min-h-11 border-b-2 px-2 text-sm font-semibold transition-colors ${office === k ? "border-accent text-ink" : "border-transparent text-mute hover:text-ink"}`}>
                  {text}
                </button>
              ))}
            </div>
          )}
          <div className="mt-4">
            <ArgentinaMap leaders={leaders} selected={district} onSelect={setDistrict} />
          </div>
          <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-mute" aria-label="Quién lidera">
            {legend.map(([text, color]) => (
              <li key={text} className="flex items-center gap-1.5">
                <span className="size-3 rounded-sm" style={{ backgroundColor: color }} /> {text}
              </li>
            ))}
            {general && (
              <li className="flex items-center gap-1.5">
                <span className="size-3 rounded-sm" style={{ backgroundColor: general.color, opacity: GENERAL_OPACITY }} /> {general.general}: {general.label}
              </li>
            )}
            {empty && (
              <li className="flex items-center gap-1.5">
                <span className="size-3 rounded-sm bg-[var(--map-empty)]" /> {mode === "consultoras" ? "Sin datos cargados" : "Sin votos"}
              </li>
            )}
          </ul>
        </div>

        <div className="grid content-start gap-6">
          <div className="card p-4 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-live="polite">
                <h2 className="wide text-2xl font-extrabold">{governors && district === "NAC" ? "Provincias con medición" : districtName(district)}</h2>
                {mode === "consultoras" && poll?.locality && <span className="tag border border-line bg-raised text-mute">{poll.locality}</span>}
              </div>
              {district !== "NAC" && (
                <button type="button" className="btn btn-alt" onClick={() => setDistrict("NAC")}>
                  <ArrowLeft size={16} aria-hidden /> {governors ? "Todas las provincias" : "Vista Nacional"}
                </button>
              )}
            </div>
            {governors && district !== "NAC" && <p className="-mt-3 mb-5 text-sm text-mute">{officeName(office, district)} 2027</p>}
            {governors && district === "NAC" ? (
              <GovernorSummary byDistrict={byDistrict} onSelect={setDistrict} />
            ) : mode === "consultoras" ? (
              <PollDetailPanel district={district} office={office} polls={list} poll={poll} onPoll={setPollId} />
            ) : shown ? (
              <CommunityPanel polls={options} poll={shown} now={now} live={live} district={district} onPoll={setCommunityId} onDistrictChange={setDistrict} />
            ) : (
              <p className="text-mute">Todavía no hay votaciones con resultados para mostrar.</p>
            )}
            {slug && district !== initialDistrict && (
              <Link href={`/provincia/${slug}`} className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-link underline underline-offset-4">
                Abrir la página de {districtName(district)}
              </Link>
            )}
          </div>
          {aside}
        </div>
      </section>

      {cards.length > 0 && (
        <section id="votar" className="mt-12">
          <h2 className={`wide text-3xl font-extrabold ${cards.length > 1 ? "" : "mx-auto max-w-2xl"}`}>Votá vos</h2>
          <p className={`mb-4 mt-1 text-mute ${cards.length > 1 ? "" : "mx-auto max-w-2xl"}`}>Un voto por dispositivo, anónimo y sin registro.</p>
          <CommunityPollGrid polls={cards} at={at} shared={shown ? { id: shown.id, live, district, onDistrictChange: setDistrict } : undefined} />
        </section>
      )}
    </>
  );
}
