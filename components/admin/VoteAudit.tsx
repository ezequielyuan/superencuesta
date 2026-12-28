"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { districtName } from "@/lib/districts";
import { fmtInt, fmtVotes } from "@/lib/format";

type Place = { district_id: string | null; city: string | null; country: string | null; votes: number; networks: number; last_at: string };
type Hour = { hour: string; votes: number; networks: number };
type Recent = { id: string; created_at: string; district_id: string | null; city: string | null; country: string | null; option: string; net: string | null };
type Audit = { total: number; networks: number; places: Place[]; hours: Hour[]; recent: Recent[] };

const TZ = "America/Argentina/Buenos_Aires";
const dateTime = new Intl.DateTimeFormat("es-AR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const hourFmt = new Intl.DateTimeFormat("es-AR", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const place = (id: string | null) => (id ? districtName(id) : "Sin detectar");
const city = (r: { city: string | null; country: string | null }) => [r.city ?? "Sin detectar", r.country && r.country !== "AR" && `(${r.country})`].filter(Boolean).join(" ");

/** Desglose de los votos reales por lugar y horario, para detectar patrones raros. */
export function VoteAudit({ pollId }: { pollId: string }) {
  const [audit, setAudit] = useState<Audit | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/votes?poll=${pollId}`);
      const data = (await res.json()) as Audit & { error?: string };
      if (res.ok) setAudit(data);
      else setError(data.error ?? "No se pudieron leer los votos.");
    } catch {
      setError("No hay conexión. Probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  const peak = Math.max(1, ...(audit?.hours.map((h) => h.votes) ?? []));
  return (
    <details className="mt-3 border-t border-line pt-3" onToggle={(e) => e.currentTarget.open && !audit && !busy && void load()}>
      <summary className="min-h-8 text-sm font-semibold">Auditar votos por lugar y horario</summary>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-danger">{error}</p>}
      {!audit && busy && <p className="mt-2 text-sm text-mute">Cargando votos…</p>}
      {(audit || error) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm">{audit && <><strong>{fmtVotes(audit.total)}</strong> desde {fmtInt(audit.networks)} {audit.networks === 1 ? "red distinta" : "redes distintas"}</>}</p>
          <button type="button" className="btn btn-alt" disabled={busy} onClick={() => void load()}><RefreshCw size={16} aria-hidden /> {busy ? "Actualizando…" : "Actualizar"}</button>
        </div>
      )}
      {audit && audit.total > 0 && (
        <div className="mt-4 grid gap-6">
          <Table title="Por provincia y ciudad" head={["Provincia", "Ciudad", "Votos", "Redes", "Último voto"]} numeric={[2, 3]}
            rows={audit.places.map((p) => [place(p.district_id), city(p), fmtInt(p.votes), fmtInt(p.networks), dateTime.format(new Date(p.last_at))])} />

          <section>
            <h4 className="font-semibold">Votos por hora</h4>
            <p className="text-sm text-mute">Últimas 48 horas con votos, hora de Argentina.</p>
            <ul className="mt-2 grid max-h-80 gap-1 overflow-y-auto text-sm">
              {audit.hours.map((h) => (
                <li key={h.hour} className="grid grid-cols-[6.5rem_minmax(0,1fr)_3rem] items-center gap-2">
                  <span className="tabular-nums text-mute">{hourFmt.format(new Date(h.hour))}</span>
                  <span className="h-4 rounded-sm bg-accent" style={{ width: `${Math.max(1, (h.votes / peak) * 100)}%` }} />
                  <span className="text-right tabular-nums">{fmtInt(h.votes)}</span>
                </li>
              ))}
            </ul>
          </section>

          <Table title="Últimos 100 votos" note="Dos votos con el mismo código de red salieron de la misma conexión." head={["Fecha y hora", "Provincia", "Ciudad", "Opción", "Red"]}
            rows={audit.recent.map((v) => [dateTime.format(new Date(v.created_at)), place(v.district_id), city(v), v.option, v.net ?? "Sin dato"])} />
        </div>
      )}
    </details>
  );
}

function Table({ title, note, head, rows, numeric = [] }: { title: string; note?: string; head: string[]; rows: string[][]; numeric?: number[] }) {
  return (
    <section className="min-w-0">
      <h4 className="font-semibold">{title}</h4>
      {note && <p className="text-sm text-mute">{note}</p>}
      <div className="mt-2 max-h-96 overflow-auto" tabIndex={0} role="region" aria-label={title}>
        <table className="w-full text-left text-sm">
          <thead className="text-mute">
            <tr>{head.map((h, i) => <th key={h} className={`whitespace-nowrap py-1 pr-4 font-medium ${numeric.includes(i) ? "text-right" : ""}`}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-line">
                {r.map((c, j) => <td key={j} className={`whitespace-nowrap py-1.5 pr-4 tabular-nums ${numeric.includes(j) ? "text-right" : ""}`}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
