"use client";

import { Maximize } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { ArgentinaMap } from "@/components/ArgentinaMap";
import { Logo } from "@/components/Logo";
import { useCommunityStats } from "@/components/useCommunityStats";
import { useNow } from "@/components/useNow";
import { DISTRICTS, districtName, PROVINCES } from "@/lib/districts";
import { externalNote, isExternal } from "@/lib/external";
import { fmtDate, fmtInt } from "@/lib/format";
import { fmtDayTime, pollPhase, sortBySchedule } from "@/lib/poll-schedule";
import { communityBars, leaderOf, pollBars, type Leader } from "@/lib/results";
import { SITE_URL } from "@/lib/site";
import type { CommunityPoll, Poll } from "@/lib/types";
import { CountUp } from "./CountUp";
import { StageBars } from "./StageBars";
import { useIdle } from "./useIdle";

const HOST = new URL(SITE_URL).host.replace(/^www\./, "");
const REFRESH_MS = 60_000;
/** El contador pasa por valores intermedios: se muestran enteros. */
const whole = (n: number) => fmtInt(Math.round(n));

/** "2d 04:15:08" o "04:15:08" */
function clock(diff: number) {
  const s = Math.max(0, Math.ceil(diff / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  const d = Math.floor(s / 86400);
  return `${d ? `${d}d ` : ""}${pad(Math.floor(s / 3600) % 24)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

/** Acepta el código (CBA) o el nombre de la dirección (cordoba). */
const findDistrict = (value: string | null) => DISTRICTS.find((d) => d.id === value?.toUpperCase() || d.slug === value?.toLowerCase())?.id ?? "NAC";

/** La selección vive en la dirección: se puede guardar cada escena de OBS con su propio link. */
export function LiveStage({ polls, community, at }: { polls: Poll[]; community: CommunityPoll[]; at: number }) {
  const params = useSearchParams();
  const router = useRouter();
  const now = useNow(at);
  const controls = useRef<HTMLDivElement>(null);
  const idle = useIdle(controls);

  // Trae encuestas nuevas y cambios de horario hechos desde el panel durante la transmisión.
  useEffect(() => {
    const t = setInterval(() => router.refresh(), REFRESH_MS);
    return () => clearInterval(t);
  }, [router]);

  const sorted = sortBySchedule(community, now);
  const slug = params.get("encuesta");
  const showCommunity = slug !== null || (!params.has("distrito") && !params.has("consultora") && sorted.length > 0);
  const vote = slug ? community.find((p) => p.slug === slug) : sorted[0];
  const district = findDistrict(params.get("distrito"));
  const inDistrict = polls.filter((p) => p.district_id === district);
  const poll = inDistrict.find((p) => p.id === params.get("consultora")) ?? inDistrict[0];

  function go(next: Record<string, string>) {
    window.history.replaceState(null, "", `/vivo?${new URLSearchParams(next)}`);
    (document.activeElement as HTMLElement | null)?.blur();
  }
  const goVote = (s: string, d = "NAC") => go({ encuesta: s, ...(d !== "NAC" && { distrito: d }) });

  const select = "h-10 max-w-52 rounded-lg border border-line bg-surface px-2 text-sm text-ink";
  return (
    <div className={`h-full ${idle ? "cursor-none" : ""}`}>
      {showCommunity ? (
        vote ? <VoteScene key={vote.id} poll={vote} district={district} now={now} /> : <Empty>Esa encuesta no existe o está desactivada.</Empty>
      ) : (
        <PollScene polls={polls} poll={poll} district={district} onDistrict={(d) => go({ distrito: d })} />
      )}

      <div
        ref={controls}
        role="group"
        aria-label="Qué mostrar"
        inert={idle}
        className={`absolute bottom-3 right-3 flex max-w-[calc(100%-1.5rem)] flex-wrap justify-end gap-2 rounded-xl border border-line bg-bg/95 p-2 transition-opacity duration-300 ${idle ? "opacity-0" : ""}`}
      >
        <select aria-label="Fuente" className={select} value={showCommunity ? "comunidad" : "consultoras"} onChange={(e) => (e.target.value === "comunidad" ? goVote(sorted[0]?.slug ?? "") : go({ distrito: "NAC" }))}>
          <option value="comunidad">Comunidad en vivo</option>
          <option value="consultoras">Consultoras 2027</option>
        </select>
        {showCommunity && sorted.length > 0 && (
          <select aria-label="Encuesta" className={select} value={vote?.slug ?? ""} onChange={(e) => goVote(e.target.value, district)}>
            {!vote && <option value="">Elegí una encuesta</option>}
            {sorted.map((p) => <option key={p.id} value={p.slug}>{p.question}</option>)}
          </select>
        )}
        <select aria-label="Provincia" className={select} value={district} onChange={(e) => (showCommunity ? vote && goVote(vote.slug, e.target.value) : go({ distrito: e.target.value }))}>
          {DISTRICTS.filter((d) => showCommunity || d.id !== "EXT").map((d) => <option key={d.id} value={d.id}>{showCommunity && d.id === "NAC" ? "Todas las ubicaciones" : d.name}</option>)}
        </select>
        {!showCommunity && inDistrict.length > 1 && (
          <select aria-label="Consultora" className={select} value={poll?.id} onChange={(e) => go({ distrito: district, consultora: e.target.value })}>
            {inDistrict.map((p) => <option key={p.id} value={p.id}>{fmtDate(p.publish_date)}, {p.pollster}{p.title && `: ${p.title}`}</option>)}
          </select>
        )}
        <button type="button" aria-label="Pantalla completa" title="Pantalla completa" className="grid size-10 place-items-center rounded-lg border border-line bg-surface" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>
          <Maximize size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** Marco común: logo y estado arriba, título, contenido y pie. Los tamaños siguen al lado menor, para 16:9 y 9:16. */
function Frame({ status, title, footer, children }: { status: ReactNode; title: string; footer: ReactNode; children: ReactNode }) {
  const size = title.length > 110 ? 4 : title.length > 60 ? 5 : 6.5;
  return (
    <div className="flex h-full flex-col gap-[2.5vmin] p-[4vmin]">
      <div className="flex items-center justify-between gap-4">
        <span className="md:[zoom:1.4] 2xl:[zoom:1.8]"><Logo /></span>
        <div className="text-[clamp(0.8rem,2.6vmin,2.2rem)] font-bold uppercase tracking-wide">{status}</div>
      </div>
      <h1 className="wide font-extrabold leading-[1.1]" style={{ fontSize: `${size}vmin` }}>{title}</h1>
      {children}
      <p className="text-[clamp(0.7rem,2vmin,1.6rem)] text-mute">{footer}</p>
    </div>
  );
}

const Empty = ({ children }: { children: ReactNode }) => (
  <Frame status={null} title="" footer={HOST}>
    <p className="grid flex-1 place-items-center text-center text-[4vmin] font-semibold text-mute">{children}</p>
  </Frame>
);

function VoteScene({ poll, district: chosen, now }: { poll: CommunityPoll; district: string; now: number }) {
  const external = isExternal(poll); // resultado traído de redes: fijo y sin desglose por provincia
  const phase = external ? "closed" : pollPhase(poll, now);
  const district = external ? "NAC" : chosen;
  const { stats, failed } = useCommunityStats(external ? undefined : poll.id, phase, true);
  const { bars, total } = communityBars(poll, stats ?? [], { district });
  const leader = phase === "closed" ? leaderOf(bars) : null;
  const tie = bars.length > 1 && bars[0].pct === bars[1].pct;
  const box = "rounded-[1.5vmin] bg-raised px-[2.5vmin] py-[1.2vmin]";
  const small = "block text-[clamp(0.7rem,2.1vmin,1.7rem)] text-mute";
  const big = "wide text-[4.6vmin] font-extrabold leading-none tabular-nums";

  return (
    <Frame
      title={poll.question}
      status={
        phase === "open" ? (
          <span className="flex items-center gap-[0.5em]"><span className="size-[0.7em] rounded-full bg-[#ef4444] motion-safe:animate-pulse" aria-hidden /> En vivo</span>
        ) : phase === "scheduled" ? "Programada" : "Resultado final"
      }
      footer={<>{phase !== "closed" && <strong className="text-link">Votá en {HOST}. </strong>}{isExternal(poll) ? externalNote(poll) : "Consulta abierta, no es una muestra representativa."}{failed && " Reconectando…"}</>}
    >
      <div className="flex flex-wrap items-stretch gap-[2vmin]">
        {phase !== "scheduled" && (
          <div className={box}>
            <span className={small}>{total === 1 ? "Voto" : "Votos"}{district !== "NAC" && ` en ${districtName(district)}`}</span>
            <span className={big} data-testid="votos">{stats || external ? <CountUp value={total} format={whole} /> : "…"}</span>
          </div>
        )}
        {phase === "scheduled" && (
          <div className={box}>
            <span className={small}>Abren las urnas el {fmtDayTime(poll.starts_at!)}. Faltan</span>
            <span className={big}>{clock(Date.parse(poll.starts_at!) - now)}</span>
          </div>
        )}
        {phase === "open" && poll.ends_at && (
          <div className={box}>
            <span className={small}>Cierre de urnas en</span>
            <span className={big}>{clock(Date.parse(poll.ends_at) - now)}</span>
          </div>
        )}
        {leader && (
          <div className={`${box} border-[0.4vmin]`} style={{ borderColor: leader.color }}>
            <span className={small}>{tie ? "Sin ganador" : "Ganador"}</span>
            <span className={big}>{leader.label}</span>
          </div>
        )}
      </div>
      <StageBars bars={phase === "scheduled" ? poll.options.map((o) => ({ key: o.id, label: o.label, color: o.color, pct: 0 })) : bars} values={phase !== "scheduled"} />
    </Frame>
  );
}

function PollScene({ polls, poll, district, onDistrict }: { polls: Poll[]; poll: Poll | undefined; district: string; onDistrict: (id: string) => void }) {
  const leaders = useMemo(() => {
    const out: Record<string, Leader | null> = {};
    for (const { id } of PROVINCES) {
      const newest = polls.find((p) => p.district_id === id); // llegan de más nueva a más vieja
      out[id] = newest ? leaderOf(pollBars(newest)) : null;
    }
    return out;
  }, [polls]);

  const tech = poll && [poll.pollster, fmtDate(poll.publish_date), poll.sample_size && `${fmtInt(poll.sample_size)} casos`, poll.margin_of_error && `Margen de error ${poll.margin_of_error}`];
  return (
    <Frame title={[districtName(district), poll?.locality].filter(Boolean).join(" · ")} status="Consultoras 2027" footer={<>{poll ? <>Fuente: {tech!.filter(Boolean).join(" · ")}. </> : null}{HOST}</>}>
      <div className="flex min-h-0 flex-1 gap-[4vmin] portrait:flex-col">
        <div className="min-h-0 shrink-0 landscape:w-[30%] portrait:h-[36%]">
          <ArgentinaMap leaders={leaders} selected={district} onSelect={onDistrict} className="size-full" />
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-[1.5vmin]">
          {poll ? (
            <>
              {poll.title && <p className="text-[3vmin] font-semibold leading-tight text-link">{poll.title}</p>}
              <StageBars key={poll.id} bars={pollBars(poll)} />
            </>
          ) : (
            <p className="grid flex-1 place-items-center text-center text-[4vmin] font-semibold text-mute">Todavía no hay encuestas de consultoras para este distrito.</p>
          )}
        </div>
      </div>
    </Frame>
  );
}
