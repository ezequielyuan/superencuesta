"use client";

import { ExternalLink, FileText, Plus, Sparkles, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deletePoll, savePoll, setPollStatus, type PollInput } from "@/app/(panel)/admin/actions";
import { DISTRICTS, districtName } from "@/lib/districts";
import { fmtDate, fmtPct } from "@/lib/format";
import { officeName, type OfficeType } from "@/lib/office";
import { pollBars } from "@/lib/results";
import type { TrackerSummary } from "@/lib/poll-tracker";
import type { Candidate, Poll } from "@/lib/types";
import { ImportDialog } from "./ImportDialog";
import { Field, Message } from "./ui";
import { useAction } from "./useAction";

/** Los candidatos cargados son los presidenciales: a gobernador se arranca con nombres libres. */
const blankResults = (office: OfficeType, candidates: Candidate[]): PollInput["results"] =>
  office === "gobernador"
    ? Array.from({ length: 3 }, () => ({ candidate_id: "", custom_label: "", percentage: "" }))
    : candidates.filter((c) => c.is_active).map((c) => ({ candidate_id: c.id, custom_label: "", percentage: "" }));

const blank = (candidates: Candidate[]): PollInput => ({
  id: null, district_id: "NAC", office_type: "presidente", locality: "", title: "", pollster: "", publish_date: "", sample_size: "", margin_of_error: "", methodology: "", source_url: "", status: "draft",
  results: blankResults("presidente", candidates),
});

const fromPoll = (p: Poll): PollInput => ({
  id: p.id, district_id: p.district_id, office_type: p.office_type, locality: p.locality ?? "", title: p.title ?? "", pollster: p.pollster, publish_date: p.publish_date,
  sample_size: p.sample_size?.toString() ?? "", margin_of_error: p.margin_of_error ?? "", methodology: p.methodology ?? "",
  source_url: p.source_url ?? "", status: p.status === "published" ? "published" : "draft",
  results: [...p.results].sort((a, b) => b.percentage - a.percentage).map((r) => ({ candidate_id: r.candidate_id ?? "", custom_label: r.custom_label ?? "", percentage: String(r.percentage) })),
});

/** Valor del filtro para las encuestas de toda la provincia o el país. */
const NO_LOCALITY = "-";

export function PollsTab({ polls, candidates }: { polls: Poll[]; candidates: Candidate[] }) {
  const [editing, setEditing] = useState<PollInput | null>(null);
  const [importing, setImporting] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);
  const [office, setOffice] = useState("");
  const [locality, setLocality] = useState("");
  const [status, setStatus] = useState("");
  const [district, setDistrict] = useState("");
  const { pending, message, run } = useAction();
  const search = usePollSearch(() => {
    setStatus("draft");
    setDistrict("");
    setOffice("");
    setLocality("");
  });
  const shown = polls.filter((p) => (!status || p.status === status) && (!district || p.district_id === district) && (!office || p.office_type === office) && (!locality || (p.locality ?? NO_LOCALITY) === locality));
  const localities = [...new Set(polls.flatMap((p) => p.locality ?? []))].sort((a, b) => a.localeCompare(b, "es"));
  const count = (s: string) => polls.filter((p) => p.status === s).length;
  const statuses = [["", `Todas (${polls.length})`], ["draft", `Borradores (${count("draft")})`], ["published", `Publicadas (${count("published")})`]];

  if (editing) {
    return <PollForm key={editing.id ?? "nueva"} initial={editing} notes={notes} candidates={candidates} onClose={() => { setEditing(null); setNotes([]); }} />;
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-main" onClick={() => setEditing(blank(candidates))}><Plus size={18} aria-hidden /> Cargar encuesta</button>
        <button type="button" className="btn btn-alt" onClick={() => setImporting(true)}><FileText size={18} aria-hidden /> Importar con IA (URL / Texto)</button>
        <button type="button" className="btn btn-alt" disabled={search.searching} onClick={search.start}>
          <Sparkles size={18} aria-hidden className={search.searching ? "animate-pulse" : ""} /> {search.searching ? "Buscando…" : "Buscar nuevas encuestas (IA)"}
        </button>
      </div>
      {importing && (
        <ImportDialog
          onClose={() => setImporting(false)}
          onImported={({ poll, notes: found }) => {
            const repeated = !!poll.source_url && polls.some((p) => p.source_url === poll.source_url);
            setImporting(false);
            setNotes(["Revisá los datos contra la nota antes de publicar.", ...found, ...(repeated ? ["Ya hay una encuesta cargada con este mismo link."] : [])]);
            setEditing(poll);
          }}
        />
      )}
      {search.searching && <p role="status" className="text-sm text-mute">Leyendo y analizando las noticias de la última semana. Puede tardar unos minutos: dejá esta página abierta.</p>}
      <Message message={search.message} />
      <div className="flex flex-wrap gap-2">
        <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-1 rounded-xl bg-raised p-1">
          {statuses.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)} className={`btn px-3 ${status === value ? "btn-main" : "text-mute hover:text-ink"}`}>{label}</button>
          ))}
        </div>
        <select aria-label="Filtrar por cargo" className="field w-auto flex-1" value={office} onChange={(e) => setOffice(e.target.value)}>
          <option value="">Todos los cargos</option>
          <option value="presidente">Presidente</option>
          <option value="gobernador">Gobernador</option>
        </select>
        <select aria-label="Filtrar por distrito" className="field w-auto flex-1" value={district} onChange={(e) => setDistrict(e.target.value)}>
          <option value="">Todos los distritos</option>
          {DISTRICTS.filter((d) => polls.some((p) => p.district_id === d.id)).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select aria-label="Filtrar por localidad" className="field w-auto flex-1" value={locality} onChange={(e) => setLocality(e.target.value)}>
          <option value="">Todas las localidades</option>
          <option value={NO_LOCALITY}>Sin localidad puntual</option>
          {localities.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>
      <Message message={message} />
      {!shown.length && <p className="text-mute">No hay encuestas para mostrar.</p>}
      <ul className="grid gap-3">
        {shown.map((p) => (
          <li key={p.id} className="card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <strong>{districtName(p.district_id)}, {p.pollster}</strong>
              <span className="tag bg-raised text-mute">{officeName(p.office_type, p.district_id)}</span>
              {p.locality && <span className="tag bg-raised text-mute">{p.locality}</span>}
              <span className={`tag bg-raised ${p.status === "draft" ? "text-link" : "text-ok"}`}>{p.status === "draft" ? "Borrador" : "Publicada"}</span>
            </div>
            <p className="mt-1 text-sm text-mute">{fmtDate(p.publish_date)}{p.title && ` · ${p.title}`}</p>
            <p className="mt-1 text-sm">{pollBars(p).slice(0, 3).map((b) => `${b.label} ${fmtPct(b.pct)}`).join(", ")}</p>
            {p.source_url && (
              <a href={p.source_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-6 items-center gap-1 text-sm text-link underline">
                Ver la nota en {p.source_url.split("/")[2].replace(/^www\./, "")} <ExternalLink size={14} aria-hidden />
              </a>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {p.status === "draft" ? (
                <button type="button" className="btn btn-main" disabled={pending} onClick={() => run(() => setPollStatus(p.id, "published"), "Encuesta publicada.")}>Publicar</button>
              ) : (
                <button type="button" className="btn btn-alt" disabled={pending} onClick={() => run(() => setPollStatus(p.id, "draft"), "La encuesta volvió a borrador.")}>Pasar a borrador</button>
              )}
              <button type="button" className="btn btn-alt" onClick={() => setEditing(fromPoll(p))}>Editar</button>
              <button type="button" className="btn text-danger" disabled={pending} onClick={() => confirm(`¿Eliminar la encuesta de ${p.pollster} (${districtName(p.district_id)})? No se puede deshacer.`) && run(() => deletePoll(p.id), "Encuesta eliminada.")}>Eliminar</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Lanza el rastreador y cuenta cuántos borradores aparecieron. */
function usePollSearch(onFound: () => void) {
  const router = useRouter();
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const start = async () => {
    setSearching(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/trigger-fetch", { method: "POST" });
      const data = (await res.json()) as Partial<TrackerSummary> & { error?: string };
      if (!res.ok) throw new Error(data.error);
      const { inserted_drafts: found = 0, scanned = 0, failed = 0, pending = 0 } = data;
      const notes = [
        found === 0 ? "No aparecieron encuestas nuevas." : found === 1 ? "Se encontró 1 borrador nuevo." : `Se encontraron ${found} borradores nuevos.`,
        `Notas revisadas: ${scanned}.`,
        failed > 0 && `No se pudieron leer: ${failed}.`,
        pending > 0 && `Quedaron ${pending} para la próxima búsqueda.`,
      ];
      setMessage({ ok: true, text: notes.filter(Boolean).join(" ") });
      if (found) onFound();
    } catch (error) {
      const text = error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError) ? error.message : "";
      setMessage({ ok: false, text: text || "La búsqueda se cortó. Probá de nuevo en unos minutos." });
    } finally {
      setSearching(false);
      router.refresh();
    }
  };
  return { searching, message, start };
}

function PollForm({ initial, notes, candidates, onClose }: { initial: PollInput; notes: string[]; candidates: Candidate[]; onClose: () => void }) {
  const [f, setF] = useState(initial);
  const { pending, message, run } = useAction();
  const set = (patch: Partial<PollInput>) => setF((prev) => ({ ...prev, ...patch }));
  const setOffice = (office: OfficeType) => {
    const untouched = !f.id && f.results.every((r) => !r.percentage && !r.custom_label);
    set({
      office_type: office,
      ...(office === "gobernador" && f.district_id === "NAC" && { district_id: "" }),
      ...(untouched && { results: blankResults(office, candidates) }),
    });
  };
  const setRow = (i: number, patch: Partial<PollInput["results"][number]>) => set({ results: f.results.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const sum = f.results.reduce((a, r) => a + (Number(r.percentage.replace(",", ".")) || 0), 0);

  return (
    <form
      className="card grid gap-4 p-4 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        const publish = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "published";
        run(() => savePoll(publish ? { ...f, status: "published" } : f), "Encuesta guardada.", onClose);
      }}
    >
      <h2 className="text-xl font-bold">{f.id ? "Editar encuesta" : "Nueva encuesta"}</h2>
      {notes.length > 0 && (
        <ul role="status" className="grid gap-1 rounded-xl bg-raised p-3 text-sm font-medium text-link">
          {notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cargo">
          <select className="field" value={f.office_type} onChange={(e) => setOffice(e.target.value as OfficeType)}>
            <option value="presidente">Presidente</option>
            <option value="gobernador">Gobernador / Jefe de Gobierno</option>
          </select>
        </Field>
        <Field label="Distrito">
          <select required className="field" value={f.district_id} onChange={(e) => set({ district_id: e.target.value })}>
            {!f.district_id && <option value="">Elegí la provincia…</option>}
            {DISTRICTS.filter((d) => d.id !== "EXT" && (d.id !== "NAC" || f.office_type === "presidente")).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Localidad (opcional)"><input className="field" maxLength={80} placeholder="Solo si se midió en una ciudad o región" value={f.locality} onChange={(e) => set({ locality: e.target.value })} /></Field>
        <Field label="Consultora"><input required className="field" value={f.pollster} onChange={(e) => set({ pollster: e.target.value })} /></Field>
        <Field label="Fecha"><input required type="date" className="field" value={f.publish_date} onChange={(e) => set({ publish_date: e.target.value })} /></Field>
        <Field label="Título (opcional)"><input className="field" value={f.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Casos"><input inputMode="numeric" className="field" value={f.sample_size} onChange={(e) => set({ sample_size: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field label="Margen de error"><input className="field" placeholder="±3,1%" value={f.margin_of_error} onChange={(e) => set({ margin_of_error: e.target.value })} /></Field>
        <Field label="Metodología" className="sm:col-span-2"><textarea rows={2} className="field py-2" value={f.methodology} onChange={(e) => set({ methodology: e.target.value })} /></Field>
        <Field label="Link a la fuente" className="sm:col-span-2"><input type="url" className="field" placeholder="https://" value={f.source_url} onChange={(e) => set({ source_url: e.target.value })} /></Field>
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">Resultados</legend>
        {f.results.map((r, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <select aria-label={`Candidato ${i + 1}`} className="field min-w-0 flex-1" value={r.candidate_id} onChange={(e) => setRow(i, { candidate_id: e.target.value })}>
              <option value="">Otro nombre…</option>
              {candidates.filter((c) => c.is_active || c.id === r.candidate_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {!r.candidate_id && <input aria-label={`Nombre ${i + 1}`} placeholder="Nombre" className="field order-last sm:order-none sm:flex-1" value={r.custom_label} onChange={(e) => setRow(i, { custom_label: e.target.value })} />}
            <input aria-label={`Porcentaje ${i + 1}`} inputMode="decimal" placeholder="%" className="field w-20 shrink-0" value={r.percentage} onChange={(e) => setRow(i, { percentage: e.target.value })} />
            <button type="button" className="btn w-11 shrink-0 px-0 text-danger" aria-label={`Quitar resultado ${i + 1}`} onClick={() => set({ results: f.results.filter((_, j) => j !== i) })}><Trash2 size={18} aria-hidden /></button>
          </div>
        ))}
        <div className="flex items-center justify-between">
          <button type="button" className="btn btn-alt" onClick={() => set({ results: [...f.results, { candidate_id: "", custom_label: "", percentage: "" }] })}><Plus size={16} aria-hidden /> Agregar</button>
          <span className={`text-sm ${sum > 101 ? "text-danger" : "text-mute"}`}>Suma: {fmtPct(sum)}</span>
        </div>
      </fieldset>

      <Field label="Estado">
        <select className="field" value={f.status} onChange={(e) => set({ status: e.target.value as PollInput["status"] })}>
          <option value="draft">Borrador (no se ve en el sitio)</option>
          <option value="published">Publicada</option>
        </select>
      </Field>
      <Message message={message} />
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-main flex-1" disabled={pending}>{pending ? "Guardando…" : f.status === "draft" ? "Guardar borrador" : "Guardar"}</button>
        {f.status === "draft" && <button value="published" className="btn btn-alt flex-1" disabled={pending}>Guardar y publicar</button>}
        <button type="button" className="btn btn-alt" onClick={onClose}>Cancelar</button>
      </div>
    </form>
  );
}
