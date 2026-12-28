"use client";

import { Check, ShieldCheck } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { browserFingerprint } from "@/lib/fingerprint";
import { TURNSTILE_SITE_KEY } from "@/lib/turnstile-config";
import type { CommunityPoll } from "@/lib/types";
import { CommunityResults } from "./CommunityResults";
import { Turnstile } from "./Turnstile";
import { useCommunityStats, type LiveStats } from "./useCommunityStats";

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

type Props = { poll: CommunityPoll; live: LiveStats; district: string; onDistrictChange: (id: string) => void };

/** Tarjeta independiente, con sus propios resultados y filtros. */
export function StandaloneCommunityPoll({ poll }: { poll: CommunityPoll }) {
  const live = useCommunityStats(poll.id);
  const [district, setDistrict] = useState("NAC");
  return <CommunityPollCard poll={poll} live={live} district={district} onDistrictChange={setDistrict} />;
}

export function CommunityPollCard({ poll, live, district, onDistrictChange }: Props) {
  const voted = useSyncExternalStore(subscribe, () => readVoted(poll.id), () => false);
  const [peek, setPeek] = useState(false);
  const [notice, setNotice] = useState("");
  const showResults = voted || peek;

  return (
    <article className="card p-4 sm:p-6">
      <h3 className="wide text-xl font-extrabold sm:text-2xl">{poll.question}</h3>
      {poll.description && <p className="mt-1 text-sm text-mute">{poll.description}</p>}

      {notice && <p role="status" className="mt-4 rounded-xl bg-raised p-3 text-sm font-medium">{notice}</p>}

      <div className="mt-5">
        {showResults ? (
          <>
            <CommunityResults poll={poll} live={live} district={district} onDistrictChange={onDistrictChange} />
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
    </article>
  );
}

function VoteForm({ poll, onPeek, onDone }: { poll: CommunityPoll; onPeek: () => void; onDone: (message: string) => void }) {
  const [option, setOption] = useState("");
  const [website, setWebsite] = useState("");
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0); // cada verificación sirve una sola vez
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const verifying = !!TURNSTILE_SITE_KEY && !!option && !token && !blocked;
  const ready = !!option && (!TURNSTILE_SITE_KEY || !!token);

  function verifyAgain() {
    setToken("");
    setBlocked(false);
    setAttempt((n) => n + 1);
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ poll_id: poll.id, option_id: option, fingerprint: browserFingerprint(), turnstile_token: token, website_url: website }),
      });
      const data = (await res.json()) as { error?: string; code?: string };
      if (res.ok) return onDone("¡Listo, tu voto ya cuenta! Así va la votación:");
      if (data.code === "already_voted") return onDone("Este dispositivo ya había votado en esta encuesta. Así va la votación:");
      setError(data.error ?? "No pudimos registrar tu voto. Probá de nuevo.");
      verifyAgain();
    } catch {
      setError("No hay conexión. Revisá tu internet y probá de nuevo.");
      verifyAgain();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="relative grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) void submit();
      }}
    >
      <fieldset>
        <legend className="mb-2 font-semibold">Tu voto</legend>
        <div className="grid gap-2">
          {poll.options.map((o) => (
            <label
              key={o.id}
              className={`flex min-h-13 cursor-pointer items-center gap-3 rounded-xl border-2 px-3 font-medium has-focus-visible:outline-3 has-focus-visible:outline-accent ${option === o.id ? "border-accent bg-raised" : "border-line hover:border-mute"}`}
            >
              <input type="radio" name={`opcion-${poll.id}`} value={o.id} checked={option === o.id} onChange={() => setOption(o.id)} className="sr-only" />
              <span className="grid size-7 shrink-0 place-items-center rounded-full text-white" style={{ backgroundColor: o.color }}>
                {option === o.id && <Check size={16} strokeWidth={3} aria-hidden />}
              </span>
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>

      {/* Trampa para bots: fuera de pantalla, sin foco y oculta para lectores de pantalla. */}
      <div aria-hidden="true" className="absolute -left-[9999px] top-0 size-px overflow-hidden">
        <label>
          No completes este campo
          <input type="text" name="website_url" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>

      {TURNSTILE_SITE_KEY && option && (
        <Turnstile key={attempt} onToken={(t) => { setToken(t); setBlocked(false); }} onError={() => { setToken(""); setBlocked(true); }} />
      )}
      {blocked && (
        <div role="alert" className="grid gap-2 rounded-xl bg-raised p-3 text-sm">
          <p>No pudimos verificar tu navegador. Si usás un bloqueador de anuncios, desactivalo para este sitio.</p>
          <button type="button" className="btn btn-alt justify-self-start" onClick={verifyAgain}>Reintentar</button>
        </div>
      )}
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}

      <div className="grid gap-2">
        <button type="submit" disabled={busy || !ready} className="btn btn-main min-h-13 text-base">
          {busy ? "Enviando…" : verifying ? "Verificando…" : "Votar"}
        </button>
        <button type="button" className="btn text-mute hover:text-ink" onClick={onPeek}>Ver resultados</button>
        <p className="flex items-start justify-center gap-1.5 text-center text-sm text-mute">
          <ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden /> 1 voto verificado por dispositivo · Ubicación detectada automáticamente
        </p>
      </div>
    </form>
  );
}
