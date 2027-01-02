"use client";

import { Check, Lock, ShieldCheck } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { isExternal } from "@/lib/external";
import { browserFingerprint } from "@/lib/fingerprint";
import { fmtCountdown, fmtDayTime, fmtWhen, pollPhase, sortBySchedule, type Phase } from "@/lib/poll-schedule";
import { TURNSTILE_SITE_KEY } from "@/lib/turnstile-config";
import type { CommunityPoll } from "@/lib/types";
import { CommunityResults } from "./CommunityResults";
import { ExternalResults } from "./ExternalResults";
import { SocialShareBar } from "./SocialShareBar";
import { Turnstile } from "./Turnstile";
import { useCommunityStats, type LiveStats } from "./useCommunityStats";
import { useNow } from "./useNow";

const VOTED_EVENT = "se:voted";
const votedKey = (id: string) => `se_voted_${id}`;
const readVoted = (id: string) => {
  try {
    return localStorage.getItem(votedKey(id)) !== null;
  } catch {
    return false;
  }
};
const markVoted = (id: string) => {
  try {
    localStorage.setItem(votedKey(id), "1");
  } catch {}
  window.dispatchEvent(new Event(VOTED_EVENT));
};
const subscribe = (cb: () => void) => {
  window.addEventListener(VOTED_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(VOTED_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

/** Encuesta que ya se está leyendo en otra parte de la página (el mapa), para no pedirla dos veces. */
type Shared = { id: string; live: LiveStats; district: string; onDistrictChange: (id: string) => void };

/** Grilla de tarjetas: abiertas, programadas y cerradas. Se reordena sola cuando abren o cierran las urnas. */
export function CommunityPollGrid({ polls, at, shared }: { polls: CommunityPoll[]; at: number; shared?: Shared }) {
  const now = useNow(at);
  if (!polls.length) return <p className="text-mute">No hay votaciones en este momento. Volvé pronto.</p>;
  return (
    <div className={polls.length > 1 ? "grid items-start gap-6 lg:grid-cols-2" : "mx-auto max-w-2xl"}>
      {sortBySchedule(polls, now).map((p) => (
        <StatsCard key={p.id} poll={p} now={now} shared={p.id === shared?.id ? shared : undefined} />
      ))}
    </div>
  );
}

/** La tarjeta sola, en su propia página. */
export function SingleCommunityPoll({ poll, at }: { poll: CommunityPoll; at: number }) {
  return <StatsCard poll={poll} now={useNow(at)} single />;
}

/** Siempre el mismo componente: si el mapa pasa a mostrar esta encuesta, no se pierde la opción que alguien estaba por votar. */
function StatsCard({ poll, now, single, shared }: { poll: CommunityPoll; now: number; single?: boolean; shared?: Shared }) {
  const own = useCommunityStats(shared || isExternal(poll) ? undefined : poll.id, pollPhase(poll, now));
  const [district, setDistrict] = useState("NAC");
  return <PollCard poll={poll} now={now} live={shared?.live ?? own} district={shared?.district ?? district} onDistrictChange={shared?.onDistrictChange ?? setDistrict} single={single} />;
}

type CardProps = { poll: CommunityPoll; now: number; live: LiveStats; district: string; onDistrictChange: (id: string) => void; single?: boolean };

function PollCard({ poll, now, live, district, onDistrictChange, single }: CardProps) {
  const voted = useSyncExternalStore(subscribe, () => readVoted(poll.id), () => false);
  const [peek, setPeek] = useState(false);
  const [notice, setNotice] = useState("");
  const phase = isExternal(poll) ? "closed" : pollPhase(poll, now);
  const resultsShown = phase === "closed" || (phase === "open" && (voted || peek));
  const external = isExternal(poll);
  const hasVotes = external || !!live.stats?.some((s) => s.votes > 0);
  const Title = single ? "h1" : "h3";
  const results = <CommunityResults poll={poll} live={live} district={district} onDistrictChange={onDistrictChange} final={phase === "closed"} />;

  return (
    <article id={poll.slug} className="card min-w-0 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        {poll.badge_label && <span className="tag bg-accent uppercase text-[#1b1400]">{poll.badge_label}</span>}
        <StatusBadge phase={phase} text={external ? "Encuesta cerrada · Resultado final" : undefined} />
      </div>
      <Title className={`wide mt-3 font-extrabold ${single ? "text-2xl leading-tight sm:text-3xl" : "text-xl sm:text-2xl"}`}>{poll.question}</Title>
      {poll.description && <p className="mt-1 text-sm text-mute">{poll.description}</p>}
      <Clock poll={poll} phase={phase} now={now} />

      {phase === "open" && notice && <p role="status" className="mt-4 rounded-xl bg-raised p-3 text-sm font-medium">{notice}</p>}

      <div className="mt-5">
        {isExternal(poll) ? (
          <ExternalResults poll={poll} />
        ) : phase === "scheduled" ? (
          <OptionList poll={poll} locked />
        ) : phase === "closed" ? (
          results
        ) : voted || peek ? (
          <>
            {results}
            {!voted && (
              <button type="button" className="btn btn-alt mt-4 w-full" onClick={() => setPeek(false)}>Volver a la votación</button>
            )}
          </>
        ) : (
          <VoteForm
            poll={poll}
            onPeek={() => setPeek(true)}
            onDone={(message) => {
              setNotice(message);
              markVoted(poll.id);
              void live.refresh();
            }}
          />
        )}
      </div>

      <SocialShareBar poll={poll} phase={phase} stats={live.stats} showDetail={!single} showPlate={!(resultsShown && hasVotes)} />
    </article>
  );
}

const STATUS: Record<Phase, { text: string; dot: string }> = {
  scheduled: { text: "Programada", dot: "bg-[#f5b90b]" },
  open: { text: "Urnas abiertas · En vivo", dot: "bg-[#22c55e] motion-safe:animate-pulse" },
  closed: { text: "Urnas cerradas · Resultado final", dot: "bg-[#ef4444]" },
};

export function StatusBadge({ phase, text }: { phase: Phase; text?: string }) {
  return (
    <span className="tag gap-1.5 bg-raised uppercase text-ink">
      <span className={`size-2 shrink-0 rounded-full ${STATUS[phase].dot}`} aria-hidden /> {text ?? STATUS[phase].text}
    </span>
  );
}

function Clock({ poll, phase, now }: { poll: CommunityPoll; phase: Phase; now: number }) {
  const line = "mt-3 text-sm tabular-nums text-mute";
  if (phase === "scheduled") {
    return (
      <div className="mt-4 rounded-xl bg-raised p-3 tabular-nums">
        <p className="text-sm text-mute">{fmtDayTime(poll.starts_at!)}{poll.ends_at && `, cierra ${fmtWhen(poll.ends_at, Date.parse(poll.starts_at!))}`}</p>
        <p className="wide text-lg font-bold">Abren las urnas en {fmtCountdown(Date.parse(poll.starts_at!) - now)}</p>
      </div>
    );
  }
  if (!poll.ends_at) return null;
  if (phase === "closed") return <p className={line}>Cerró el {fmtDayTime(poll.ends_at)}</p>;
  return (
    <p className={line}>
      Cierra {fmtWhen(poll.ends_at, now)} · <strong className="text-ink">Quedan {fmtCountdown(Date.parse(poll.ends_at) - now)}</strong>
    </p>
  );
}

function OptionList({ poll, choice = "", locked, sending, onPick }: { poll: CommunityPoll; choice?: string; locked?: boolean; sending?: boolean; onPick?: (id: string) => void }) {
  return (
    <ul className="grid gap-2" aria-label="Opciones">
      {poll.options.map((o) => (
        <li key={o.id}>
          <button
            type="button"
            disabled={locked || sending}
            aria-pressed={locked ? undefined : choice === o.id}
            onClick={() => onPick?.(o.id)}
            className={`flex min-h-13 w-full items-center gap-3 rounded-xl border-2 px-3 text-left font-medium ${choice === o.id ? "border-accent bg-raised" : "border-line enabled:hover:border-mute disabled:opacity-60"}`}
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full text-white" style={{ backgroundColor: o.color }}>
              {locked ? <Lock size={14} aria-hidden /> : choice === o.id && <Check size={16} strokeWidth={3} aria-hidden />}
            </span>
            {o.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Elegir una opción no vota: el voto sale con "Confirmar voto". Turnstile se verifica mientras tanto. */
function VoteForm({ poll, onPeek, onDone }: { poll: CommunityPoll; onPeek: () => void; onDone: (message: string) => void }) {
  const [choice, setChoice] = useState("");
  const [website, setWebsite] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0); // cada verificación sirve una sola vez
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false);

  function verifyAgain() {
    setToken("");
    setBlocked(false);
    setAttempt((n) => n + 1);
  }

  /** Deja la opción elegida para que se pueda volver a confirmar. */
  function release(message: string) {
    setConfirmed(false);
    setError(message);
    verifyAgain();
  }

  async function send(verification: string) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setBlocked(false);
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ poll_id: poll.id, option_id: choice, fingerprint: browserFingerprint(), turnstile_token: verification, website_url: website }),
      });
      const data = (await res.json()) as { error?: string; code?: string };
      if (res.ok) return onDone("¡Listo, tu voto ya cuenta! Así va la votación:");
      if (data.code === "already_voted") return onDone("Este dispositivo ya había votado en esta encuesta. Así va la votación:");
      release(data.error ?? "No pudimos registrar tu voto. Probá de nuevo.");
    } catch {
      release("No hay conexión. Revisá tu internet y probá de nuevo.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  function confirmVote() {
    if (!choice || confirmed) return;
    setConfirmed(true);
    setError("");
    if (!TURNSTILE_SITE_KEY || token) void send(token);
    else if (blocked) verifyAgain();
  }

  function onToken(value: string) {
    setToken(value); // vacío cuando vence; Turnstile lo renueva solo
    if (!value) return;
    setBlocked(false);
    if (confirmed) void send(value);
  }

  return (
    <form className="relative grid gap-4" onSubmit={(e) => { e.preventDefault(); confirmVote(); }}>
      <OptionList poll={poll} choice={choice} sending={confirmed} onPick={(id) => { setChoice(id); setError(""); }} />

      {/* Trampa para bots: fuera de pantalla, sin foco y oculta para lectores de pantalla. */}
      <div aria-hidden="true" className="absolute -left-[9999px] top-0 size-px overflow-hidden">
        <label>
          No completes este campo
          <input type="text" name="website_url" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>

      {TURNSTILE_SITE_KEY && choice && (
        <Turnstile key={attempt} onToken={onToken} onError={() => { if (!sending.current) { setBlocked(true); setConfirmed(false); } }} />
      )}
      {blocked && (
        <div role="alert" className="grid gap-2 rounded-xl bg-raised p-3 text-sm">
          <p>No pudimos verificar tu navegador. Si usás un bloqueador de anuncios, desactivalo para este sitio.</p>
          <button type="button" className="btn btn-alt justify-self-start" onClick={verifyAgain}>Reintentar</button>
        </div>
      )}
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}

      <div className="grid gap-1 text-center text-sm text-mute">
        <button type="submit" disabled={!choice || confirmed || blocked} className="btn btn-main min-h-13 text-base">
          {busy ? "Enviando tu voto…" : confirmed ? "Verificando…" : "Confirmar voto"}
        </button>
        <p role="status" className="mt-1">{choice ? "Una vez confirmado, el voto no se puede cambiar." : "Elegí una opción y confirmá tu voto."}</p>
        <button type="button" className="btn text-mute hover:text-ink" disabled={confirmed} onClick={onPeek}>Ver resultados</button>
        <p className="flex items-start justify-center gap-1.5">
          <ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden /> 1 voto verificado por dispositivo · Ubicación detectada automáticamente
        </p>
      </div>
    </form>
  );
}
