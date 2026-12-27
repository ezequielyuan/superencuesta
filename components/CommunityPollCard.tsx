"use client";

import { Check, MapPin } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { districtName, VOTE_DISTRICTS } from "@/lib/districts";
import { browserFingerprint } from "@/lib/fingerprint";
import { AGE_RANGES, type CommunityPoll } from "@/lib/types";
import { CommunityResults } from "./CommunityResults";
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
  const [age, setAge] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [detected, setDetected] = useState<{ district_id: string | null; city: string | null } | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/geo", { signal: ctrl.signal })
      .then((r) => r.json())
      .then(setDetected)
      .catch(() => {}); // sin detección, la persona elige su provincia a mano
    return () => ctrl.abort();
  }, []);

  const district = picked ?? detected?.district_id ?? "";
  const showSelect = editing || !district;
  const missing = !option ? "Elegí una opción" : !age ? "Elegí tu edad" : !district ? "Elegí tu provincia" : "";

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ poll_id: poll.id, option_id: option, district_id: district, age_range: age, fingerprint: browserFingerprint() }),
      });
      const data = (await res.json()) as { error?: string; code?: string };
      if (res.ok) return onDone("¡Listo, tu voto ya cuenta! Así va la votación:");
      if (data.code === "already_voted") return onDone("Este dispositivo ya había votado en esta encuesta. Así va la votación:");
      setError(data.error ?? "No pudimos registrar tu voto. Probá de nuevo.");
    } catch {
      setError("No hay conexión. Revisá tu internet y probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="grid gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!missing) void submit();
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

      <fieldset>
        <legend className="mb-2 font-semibold">Tu edad</legend>
        <div className="grid grid-cols-5 gap-1.5">
          {AGE_RANGES.map((a) => (
            <button key={a} type="button" aria-pressed={age === a} onClick={() => setAge(a)} className={`btn px-0 ${age === a ? "btn-main" : "btn-alt"}`}>
              {a}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <p className="mb-2 font-semibold" id={`lugar-${poll.id}`}>Tu provincia</p>
        {showSelect ? (
          <select
            className="field"
            aria-labelledby={`lugar-${poll.id}`}
            value={district}
            onChange={(e) => {
              setPicked(e.target.value);
              setEditing(false);
            }}
          >
            <option value="" disabled>Elegí dónde votás</option>
            {VOTE_DISTRICTS.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-raised py-1 pl-3 pr-1">
            <span className="flex min-w-0 items-center gap-2">
              <MapPin size={18} className="shrink-0 text-link" aria-hidden />
              <span className="font-medium">{districtName(district)}</span>
            </span>
            <button type="button" className="btn text-link" onClick={() => setEditing(true)}>Cambiar</button>
          </div>
        )}
        {!picked && district && <p className="mt-1.5 text-sm text-mute">Detectada por tu conexión. Si usás datos móviles o VPN, revisala.</p>}
      </div>

      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}

      <div className="grid gap-2">
        <button type="submit" disabled={busy || !!missing} className="btn btn-main min-h-13 text-base">
          {busy ? "Enviando…" : missing || "Votar"}
        </button>
        <button type="button" className="btn text-mute hover:text-ink" onClick={onPeek}>Ver resultados</button>
      </div>
    </form>
  );
}
