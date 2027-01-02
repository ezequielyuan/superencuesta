"use client";

import { useId } from "react";
import { fmtWindow, fromArgentinaInput, pollPhase, toArgentinaInput } from "@/lib/poll-schedule";
import type { CommunityPoll } from "@/lib/types";
import { Field } from "./ui";

/** Fechas como texto de datetime-local, siempre en hora argentina. El servidor las convierte a UTC. */
export type ScheduleInput = { badge_label: string; starts_at: string; ends_at: string };

export const EMPTY_SCHEDULE: ScheduleInput = { badge_label: "", starts_at: "", ends_at: "" };
export const scheduleOf = (p: CommunityPoll): ScheduleInput => ({
  badge_label: p.badge_label ?? "",
  starts_at: p.starts_at ? toArgentinaInput(Date.parse(p.starts_at)) : "",
  ends_at: p.ends_at ? toArgentinaInput(Date.parse(p.ends_at)) : "",
});

const BADGES = ["PRESIDENCIALES 2027", "ELECCIÓN 2027", "EN VIVO", "ENCUESTA EN X", "ENCUESTA EN INSTAGRAM", "DEBATE", "ENTREVISTA", "ECONOMÍA", "TEMA DEL DÍA"];
const HOUR = 60 * 60 * 1000;

const openFor = (hours: number) => {
  const now = Date.now();
  return { starts_at: toArgentinaInput(now), ends_at: toArgentinaInput(now + hours * HOUR) };
};

/** 07:00 a 18:00 del día elegido en Apertura; si no hay o ya pasó, de la próxima jornada completa. */
function votingDay(starts: string) {
  const at = (day: string) => Date.parse(`${day}T07:00:00-03:00`);
  const today = toArgentinaInput(Date.now()).slice(0, 10);
  const chosen = starts.slice(0, 10);
  const day = chosen && at(chosen) > Date.now() ? chosen : at(today) > Date.now() ? today : toArgentinaInput(at(today) + 24 * HOUR).slice(0, 10);
  return { starts_at: `${day}T07:00`, ends_at: `${day}T18:00` };
}

export function BadgeField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const list = useId();
  return (
    <>
      <Field label="Etiqueta / Categoría (opcional)">
        <input list={list} maxLength={40} className="field uppercase placeholder:normal-case" placeholder="Ej.: Presidenciales 2027" value={value} onChange={(e) => onChange(e.target.value)} />
      </Field>
      <datalist id={list}>{BADGES.map((b) => <option key={b} value={b} />)}</datalist>
    </>
  );
}

export function ScheduleFields({ value, onChange, existing }: { value: ScheduleInput; onChange: (v: ScheduleInput) => void; existing?: boolean }) {
  const set = (patch: Partial<ScheduleInput>) => onChange({ ...value, ...patch });
  const quick = [
    { label: "Abrir ahora por 12 hs", get: () => openFor(12) },
    { label: "Abrir ahora por 24 hs", get: () => openFor(24) },
    { label: "Jornada 07:00 a 18:00 hs", get: () => votingDay(value.starts_at) },
    ...(existing ? [{ label: "Cerrar ahora", get: () => ({ ends_at: toArgentinaInput(Date.now()) }) }] : []),
    { label: "Sin horario", get: () => ({ starts_at: "", ends_at: "" }) },
  ];
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 font-semibold">Etiqueta y horario</legend>
      <BadgeField value={value.badge_label} onChange={(badge_label) => set({ badge_label })} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Atajos de horario">
        {quick.map((q) => <button key={q.label} type="button" className="btn btn-alt px-3" onClick={() => set(q.get())}>{q.label}</button>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Apertura de urnas"><input type="datetime-local" className="field" value={value.starts_at} onChange={(e) => set({ starts_at: e.target.value })} /></Field>
        <Field label="Cierre de urnas"><input type="datetime-local" className="field" value={value.ends_at} onChange={(e) => set({ ends_at: e.target.value })} /></Field>
      </div>
      <p className="text-sm text-mute">{describe(value)}</p>
    </fieldset>
  );
}

function describe({ starts_at, ends_at }: ScheduleInput) {
  const schedule = { starts_at: fromArgentinaInput(starts_at), ends_at: fromArgentinaInput(ends_at) };
  if (schedule.starts_at && schedule.ends_at && schedule.ends_at <= schedule.starts_at) return "El cierre tiene que ser posterior a la apertura.";
  const text = fmtWindow(schedule);
  if (!text) return "Hora de Argentina. Sin apertura, abre al guardar. Sin cierre, queda abierta hasta que la desactives.";
  return `Hora de Argentina: ${text}.`;
}

export const phaseLabel = (p: CommunityPoll, now: number) => ({ open: "Urnas abiertas", scheduled: "Programada", closed: "Urnas cerradas" })[pollPhase(p, now)];
