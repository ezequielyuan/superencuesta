"use client";

import { CalendarClock, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { createCommunityPoll, deleteCommunityPoll, setCommunityActive, setFeatured, updateCommunitySchedule } from "@/app/(panel)/admin/actions";
import { useCommunityStats } from "@/components/useCommunityStats";
import { useNow } from "@/components/useNow";
import { VOTE_DISTRICTS } from "@/lib/districts";
import { isExternal } from "@/lib/external";
import { fmtInt, fmtPct, fmtVotes } from "@/lib/format";
import { fmtDayTime, fmtWindow } from "@/lib/poll-schedule";
import { communityBars, leaderOf } from "@/lib/results";
import { AGE_RANGES, type CommunityPoll } from "@/lib/types";
import { EditPollDialog } from "./EditPollDialog";
import { ImportClosedForm } from "./ImportClosedForm";
import { EMPTY_SCHEDULE, phaseLabel, ScheduleFields, scheduleOf } from "./ScheduleFields";
import { ColorInput, Field, Message } from "./ui";
import { useAction } from "./useAction";
import { VoteAudit } from "./VoteAudit";

const PALETTE = ["#0284C7", "#DC2626", "#D97706", "#16A34A", "#7C3AED", "#DB2777", "#0D9488", "#64748B"];

export function CommunityTab({ polls, at }: { polls: CommunityPoll[]; at: number }) {
  const now = useNow(at);
  const [editing, setEditing] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const { pending, message, run } = useAction();
  return (
    <div className="grid gap-4">
      {creating ? <NewPoll onClose={() => setCreating(false)} /> : (
        <button type="button" className="btn btn-main justify-self-start" onClick={() => setCreating(true)}><Plus size={18} aria-hidden /> Nueva encuesta</button>
      )}
      <Message message={message} />
      {!polls.length && <p className="text-mute">Todavía no creaste encuestas.</p>}
      <ul className="grid gap-3">
        {polls.map((p) => (
          <li key={p.id} className="card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <strong>{p.question}</strong>
              <span className={`tag bg-raised ${p.is_active ? "text-ok" : "text-mute"}`}>{!p.is_active ? "Desactivada" : isExternal(p) ? "Resultado de redes" : phaseLabel(p, now)}</span>
              {p.badge_label && <span className="tag bg-raised text-link">{p.badge_label}</span>}
              {p.is_featured && <span className="tag bg-accent text-[#1b1400]">Destacada</span>}
            </div>
            <p className="mt-1 text-sm text-mute">{isExternal(p) ? `${p.external_source} · ${fmtVotes(p.external_total_votes)} · Cerró el ${fmtDayTime(p.ends_at!)}` : fmtWindow(p) ?? "Sin horario: abierta hasta que la desactives."}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {!isExternal(p) && <button type="button" className="btn btn-alt" aria-expanded={editing === p.id} onClick={() => setEditing(editing === p.id ? null : p.id)}><CalendarClock size={16} aria-hidden /> Editar horario</button>}
              <button type="button" className="btn btn-alt" aria-haspopup="dialog" onClick={() => { setEditing(null); setEditingContent(p.id); }}><Pencil size={16} aria-hidden /> Editar</button>
              <button type="button" className="btn btn-alt" disabled={pending} onClick={() => run(() => setCommunityActive(p.id, !p.is_active), p.is_active ? "Encuesta desactivada." : "Encuesta activada.")}>{p.is_active ? "Desactivar" : "Activar"}</button>
              <button type="button" className="btn btn-alt" disabled={pending} onClick={() => run(() => setFeatured(p.is_featured ? null : p.id), p.is_featured ? "Ya no hay encuesta destacada: el mapa muestra la más reciente." : "Ahora es la encuesta destacada.")}><Star size={16} aria-hidden /> {p.is_featured ? "Quitar destacada" : "Destacar"}</button>
              <button type="button" className="btn text-danger" disabled={pending} onClick={() => confirm(`¿Eliminar "${p.question}" y todos sus votos? No se puede deshacer.`) && run(() => deleteCommunityPoll(p.id), "Encuesta eliminada.")}>Eliminar</button>
            </div>
            {editing === p.id && <EditSchedule poll={p} onClose={() => setEditing(null)} />}
            {editingContent === p.id && <EditPollDialog poll={p} onClose={() => setEditingContent(null)} />}
            {isExternal(p) ? (
              <p className="mt-3 border-t border-line pt-3 text-sm">{communityBars(p, [], {}).bars.map((b) => `${b.label} ${fmtPct(b.pct)}`).join(" · ")}</p>
            ) : (
              <>
                {p.is_active ? <Breakdown poll={p} /> : <p className="mt-3 text-sm text-mute">Activala para ver el desglose de votos.</p>}
                <VoteAudit pollId={p.id} />
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function EditSchedule({ poll, onClose }: { poll: CommunityPoll; onClose: () => void }) {
  const [schedule, setSchedule] = useState(() => scheduleOf(poll));
  const { pending, message, run } = useAction();
  return (
    <form
      className="mt-3 grid gap-4 rounded-xl border border-line p-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateCommunitySchedule(poll.id, schedule), "Horario guardado.", onClose);
      }}
    >
      <ScheduleFields value={schedule} onChange={setSchedule} existing />
      <Message message={message} />
      <div className="flex gap-2">
        <button className="btn btn-main flex-1" disabled={pending}>{pending ? "Guardando…" : "Guardar horario"}</button>
        <button type="button" className="btn btn-alt" onClick={onClose}>Cancelar</button>
      </div>
    </form>
  );
}

function Breakdown({ poll }: { poll: CommunityPoll }) {
  const { stats, failed } = useCommunityStats(poll.id);
  if (!stats) return <p className="mt-3 text-sm text-mute">{failed ? "No se pudieron cargar los votos." : "Cargando votos…"}</p>;
  const all = communityBars(poll, stats, {});
  const row = (label: string, filter: { district?: string; age?: string }) => {
    const { bars, total } = communityBars(poll, stats, filter);
    return { label, total, leader: leaderOf(bars) };
  };
  const byAge = AGE_RANGES.map((a) => row(a, { age: a })).filter((r) => r.total);
  const byPlace = VOTE_DISTRICTS.map((d) => row(d.name, { district: d.id })).filter((r) => r.total).sort((a, b) => b.total - a.total);
  const unplaced = all.total - byPlace.reduce((n, r) => n + r.total, 0);
  return (
    <details className="mt-3 border-t border-line pt-3">
      <summary className="min-h-8 text-sm font-semibold">{fmtVotes(all.total)}{all.total > 0 && ", ver desglose"}</summary>
      {all.total > 0 && (
        <div className="mt-2 grid gap-5 md:grid-cols-2">
          <div className="self-start">
            <StatTable title="Por provincia" rows={byPlace} />
            {unplaced > 0 && <p className="mt-2 text-sm text-mute">{fmtVotes(unplaced)} sin provincia detectada.</p>}
          </div>
          {byAge.length > 0 && <StatTable title="Por edad" rows={byAge} />}
        </div>
      )}
    </details>
  );
}

function StatTable({ title, rows }: { title: string; rows: { label: string; total: number; leader: ReturnType<typeof leaderOf> }[] }) {
  return (
    <table className="w-full self-start text-left text-sm">
      <thead className="text-mute">
        <tr><th className="py-1 font-medium">{title}</th><th className="px-2 text-right font-medium">Votos</th><th className="font-medium">Primero</th></tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className="border-t border-line">
            <td className="py-1.5">{r.label}</td>
            <td className="px-2 text-right tabular-nums">{fmtInt(r.total)}</td>
            <td>{r.leader ? `${r.leader.label} ${fmtPct(r.leader.pct)}` : "Sin votos"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Dos caminos: abrir una votación en el sitio o cargar el resultado de una que ya cerró en redes. */
function NewPoll({ onClose }: { onClose: () => void }) {
  const [closed, setClosed] = useState(false);
  return (
    <section className="card grid gap-4 p-4 sm:p-6">
      <h2 className="text-xl font-bold">Nueva encuesta</h2>
      <div className="grid gap-1 rounded-xl bg-raised p-1 sm:grid-cols-2" role="group" aria-label="Tipo de encuesta">
        {([[false, "Votación en SuperEncuesta"], [true, "Importar resultado cerrado de Redes (X / Instagram)"]] as const).map(([k, text]) => (
          <button key={text} type="button" aria-pressed={closed === k} onClick={() => setClosed(k)} className={`btn px-2 leading-tight ${closed === k ? "btn-main" : "text-mute hover:text-ink"}`}>{text}</button>
        ))}
      </div>
      {/* Los dos quedan montados para no perder un formulario a medio cargar */}
      <div hidden={closed}><CreateForm onClose={onClose} /></div>
      <div hidden={!closed}><ImportClosedForm palette={PALETTE} onClose={onClose} /></div>
    </section>
  );
}

function CreateForm({ onClose }: { onClose: () => void }) {
  const [question, setQuestion] = useState("");
  const [description, setDescription] = useState("");
  const [options, setOptions] = useState([0, 1].map((i) => ({ label: "", color_hex: PALETTE[i] })));
  const [schedule, setSchedule] = useState(EMPTY_SCHEDULE);
  const { pending, message, run } = useAction();
  const setOpt = (i: number, patch: Partial<(typeof options)[number]>) => setOptions(options.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => createCommunityPoll({ question, description, options, ...schedule }), "Encuesta creada.", onClose);
      }}
    >
      <Field label="Pregunta"><input required maxLength={200} className="field" value={question} onChange={(e) => setQuestion(e.target.value)} /></Field>
      <Field label="Descripción (opcional)"><input className="field" value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">Opciones</legend>
        {options.map((o, i) => (
          <div key={i} className="flex gap-2">
            <ColorInput label={`Color de la opción ${i + 1}`} value={o.color_hex} onChange={(color_hex) => setOpt(i, { color_hex })} />
            <input aria-label={`Opción ${i + 1}`} maxLength={80} className="field" value={o.label} onChange={(e) => setOpt(i, { label: e.target.value })} />
            {options.length > 2 && <button type="button" className="btn w-11 shrink-0 px-0 text-danger" aria-label={`Quitar opción ${i + 1}`} onClick={() => setOptions(options.filter((_, j) => j !== i))}><Trash2 size={18} aria-hidden /></button>}
          </div>
        ))}
        <button type="button" className="btn btn-alt justify-self-start" onClick={() => setOptions([...options, { label: "", color_hex: PALETTE[options.length % PALETTE.length] }])}><Plus size={16} aria-hidden /> Agregar opción</button>
      </fieldset>
      <ScheduleFields value={schedule} onChange={setSchedule} />
      <p className="text-sm text-mute">Después de crearla vas a poder corregir los nombres y colores, pero no agregar ni quitar opciones.</p>
      <Message message={message} />
      <div className="flex gap-2">
        <button className="btn btn-main flex-1" disabled={pending}>{pending ? "Creando…" : "Crear encuesta"}</button>
        <button type="button" className="btn btn-alt" onClick={onClose}>Cancelar</button>
      </div>
    </form>
  );
}
