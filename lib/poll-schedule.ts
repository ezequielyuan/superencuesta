import type { CommunityPoll } from "./types";

export type Phase = "open" | "scheduled" | "closed";
type Schedule = Pick<CommunityPoll, "starts_at" | "ends_at">;

const ms = (iso: string | null) => (iso ? Date.parse(iso) : null);

export function pollPhase(p: Schedule, now: number): Phase {
  const start = ms(p.starts_at);
  const end = ms(p.ends_at);
  if (end !== null && end <= now) return "closed";
  return start !== null && start > now ? "scheduled" : "open";
}

const RANK: Record<Phase, number> = { open: 0, scheduled: 1, closed: 2 };

/** Abiertas (destacada primero, después la que cierra antes), programadas (la próxima primero) y cerradas (la más reciente primero). */
export function sortBySchedule(polls: CommunityPoll[], now: number) {
  return polls
    .map((p) => ({ p, phase: pollPhase(p, now) }))
    .sort((a, b) => {
      if (a.phase !== b.phase) return RANK[a.phase] - RANK[b.phase];
      if (a.phase === "closed") return ms(b.p.ends_at)! - ms(a.p.ends_at)!;
      if (a.phase === "scheduled") return ms(a.p.starts_at)! - ms(b.p.starts_at)!;
      return Number(b.p.is_featured) - Number(a.p.is_featured) || (ms(a.p.ends_at) ?? Infinity) - (ms(b.p.ends_at) ?? Infinity) || 0;
    })
    .map(({ p }) => p);
}

/** Las que ya tienen resultados para mostrar: la destacada primero, esté abierta o cerrada, y después las abiertas y las últimas que cerraron. */
export function pollsWithResults(polls: CommunityPoll[], now: number) {
  return sortBySchedule(polls, now)
    .filter((p) => pollPhase(p, now) !== "scheduled")
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
}

// ---------- Hora de Argentina: UTC-3 fija, sin depender de la zona del navegador ni del servidor ----------

const AR_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Instante -> "2026-12-31T07:00" en hora argentina (formato de los inputs datetime-local). */
export const toArgentinaInput = (time: number) => new Date(time - AR_OFFSET_MS).toISOString().slice(0, 16);

/** "2026-12-31T07:00" en hora argentina -> ISO en UTC. null si la fecha no es válida. */
export function fromArgentinaInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00-03:00`);
  return Number.isNaN(date.getTime()) || toArgentinaInput(date.getTime()) !== value ? null : date.toISOString();
}

const split = (time: number) => {
  const [date, hour] = toArgentinaInput(time).split("T");
  const [, month, day] = date.split("-");
  return { date, day: `${day}/${month}`, hour };
};

/** "31/12 · 07:00 hs" */
export function fmtDayTime(iso: string) {
  const { day, hour } = split(Date.parse(iso));
  return `${day} · ${hour} hs`;
}

/** "a las 18:00 hs" si es hoy, "el 31/12 · 18:00 hs" si no. */
export function fmtWhen(iso: string, now: number) {
  const t = split(Date.parse(iso));
  return t.date === split(now).date ? `a las ${t.hour} hs` : `el ${fmtDayTime(iso)}`;
}

/** Horario completo, sin depender de la hora actual. null si la encuesta no tiene horario. */
export function fmtWindow({ starts_at, ends_at }: Schedule) {
  if (starts_at && ends_at) {
    const a = split(Date.parse(starts_at));
    const b = split(Date.parse(ends_at));
    return a.date === b.date ? `${a.day} de ${a.hour} a ${b.hour} hs` : `${a.day} ${a.hour} hs al ${b.day} ${b.hour} hs`;
  }
  if (starts_at) return `Desde el ${fmtDayTime(starts_at)}`;
  return ends_at ? `Hasta el ${fmtDayTime(ends_at)}` : null;
}

/** "2d 04h 15m", "04h 15m" o, en la última hora, "15m 08s". */
export function fmtCountdown(diff: number) {
  const s = Math.max(0, Math.ceil(diff / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  const d = Math.floor(s / 86400);
  const h = Math.floor(s / 3600) % 24;
  const m = Math.floor(s / 60) % 60;
  if (d) return `${d}d ${pad(h)}h ${pad(m)}m`;
  return h ? `${pad(h)}h ${pad(m)}m` : `${pad(m)}m ${pad(s % 60)}s`;
}
